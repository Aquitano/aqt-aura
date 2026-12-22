import type { YoutubeToggleId, YoutubeToggles } from '@/utils/youtube';

/** Segment categories by the toggle that skips them, in the colors SponsorBlock uses. */
export const SKIP_TOGGLES = {
    'skip-sponsor': { category: 'sponsor', noun: 'sponsor', color: '#00d400' },
    'skip-selfpromo': { category: 'selfpromo', noun: 'self-promotion', color: '#ffff00' },
    'skip-interaction': { category: 'interaction', noun: 'reminder', color: '#cc00ff' },
    'skip-intro': { category: 'intro', noun: 'intro', color: '#00ffff' },
    'skip-outro': { category: 'outro', noun: 'outro', color: '#0202ed' },
} as const satisfies Partial<Record<YoutubeToggleId, object>>;

export type SkipToggle = keyof typeof SKIP_TOGGLES;

export interface Segment {
    readonly toggle: SkipToggle;
    readonly start: number;
    readonly end: number;
    /** Length of the video when the segment was submitted; 0 if unknown. */
    readonly videoDuration: number;
}

const API_URL = 'https://sponsor.ajay.app/api/skipSegments';
const HASH_PREFIX_LENGTH = 5;
// Creators re-cut videos after segments were submitted, which shifts every timestamp.
const DURATION_TOLERANCE_S = 2;
// Browsers can land a seek slightly before its target, which would count as inside the segment again.
const SEEK_TOLERANCE_S = 0.05;

const SKIP_TOGGLE_IDS = Object.keys(SKIP_TOGGLES) as SkipToggle[];

export function isSkippingEnabled(toggles: YoutubeToggles): boolean {
    return SKIP_TOGGLE_IDS.some((id) => toggles[id]);
}

/** Looks segments up by a prefix of the hashed id, so the server cannot tell which video is watched. */
export async function fetchSegments(videoId: string): Promise<Segment[]> {
    const categories = SKIP_TOGGLE_IDS.map((id) => SKIP_TOGGLES[id].category);
    const query = new URLSearchParams({ categories: JSON.stringify(categories), actionType: 'skip' });
    try {
        const prefix = (await sha256Hex(videoId)).slice(0, HASH_PREFIX_LENGTH);
        const response = await fetch(`${API_URL}/${prefix}?${query}`, {
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
        });
        // 404 means that no video with this prefix has segments.
        return response.ok ? parseSegments(await response.json(), videoId) : [];
    } catch {
        return [];
    }
}

export function parseSegments(response: unknown, videoId: string): Segment[] {
    if (!Array.isArray(response)) return [];
    const video = response.filter(isRecord).find((entry) => entry.videoID === videoId);
    if (!Array.isArray(video?.segments)) return [];

    return video.segments.filter(isRecord).flatMap(({ category, segment, videoDuration }) => {
        const toggle = SKIP_TOGGLE_IDS.find((id) => SKIP_TOGGLES[id].category === category);
        if (!toggle || !Array.isArray(segment)) return [];
        const [start, end] = segment as unknown[];
        if (typeof start !== 'number' || typeof end !== 'number' || end <= start) return [];
        return [{ toggle, start, end, videoDuration: typeof videoDuration === 'number' ? videoDuration : 0 }];
    });
}

/** Enabled segments that fit the video, leaving out those made for a different cut of it. */
export function usableSegments(segments: readonly Segment[], toggles: YoutubeToggles, duration: number): Segment[] {
    // Livestreams have no fixed length to check segments against.
    if (!Number.isFinite(duration)) return [];
    return segments.filter(
        ({ toggle, end, videoDuration }) =>
            toggles[toggle] &&
            end <= duration + DURATION_TOLERANCE_S &&
            (videoDuration === 0 || Math.abs(videoDuration - duration) <= DURATION_TOLERANCE_S),
    );
}

export function segmentAt(segments: readonly Segment[], time: number, duration: number): Segment | undefined {
    return segments.find(({ start, end }) => time >= start && time < Math.min(end, duration) - SEEK_TOLERANCE_S);
}

async function sha256Hex(text: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}
