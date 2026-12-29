export const AUTOPLAY_MODES = ['native', 'off', 'playlist', 'mix'] as const;
export type AutoplayMode = (typeof AUTOPLAY_MODES)[number];

export const DEFAULT_AUTOPLAY_MODE: AutoplayMode = 'native';
export const DEFAULT_MIX_LIMIT = 10;
export const MIN_MIX_LIMIT = 1;
export const MAX_MIX_LIMIT = 50;

export const autoplayModeItem = storage.defineItem<AutoplayMode>('local:youtube_autoplay_mode', {
    fallback: DEFAULT_AUTOPLAY_MODE,
});

export const autoplayMixLimitItem = storage.defineItem<number>('local:youtube_autoplay_mix_limit', {
    fallback: DEFAULT_MIX_LIMIT,
});

export type AutoplayListKind = 'none' | 'playlist' | 'mix';

export function normalizeAutoplayMode(value: unknown): AutoplayMode {
    return typeof value === 'string' && AUTOPLAY_MODES.includes(value as AutoplayMode)
        ? (value as AutoplayMode)
        : DEFAULT_AUTOPLAY_MODE;
}

export function normalizeMixLimit(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_MIX_LIMIT;
    return Math.max(MIN_MIX_LIMIT, Math.min(MAX_MIX_LIMIT, Math.round(value)));
}

export function formatAutoplayMode(mode: AutoplayMode, mixLimit: number): string {
    switch (normalizeAutoplayMode(mode)) {
        case 'off':
            return 'Off';
        case 'playlist':
            return 'Playlists only';
        case 'mix':
            return `Playlists + Mixes up to ${normalizeMixLimit(mixLimit)}`;
        default:
            return 'YouTube decides';
    }
}

export function autoplayListKind(url: URL | string): AutoplayListKind {
    const parsed = typeof url === 'string' ? new URL(url, 'https://www.youtube.com') : url;
    const list = parsed.searchParams.get('list');
    if (!list) return 'none';
    return list.startsWith('RD') ? 'mix' : 'playlist';
}

export function shouldStopAutoplay(
    mode: AutoplayMode,
    listKind: AutoplayListKind,
    mixCount: number,
    mixLimit: number,
): boolean {
    switch (normalizeAutoplayMode(mode)) {
        case 'off':
            return true;
        case 'playlist':
            return listKind !== 'playlist';
        case 'mix':
            return listKind === 'none' || (listKind === 'mix' && mixCount >= normalizeMixLimit(mixLimit));
        default:
            return false;
    }
}
