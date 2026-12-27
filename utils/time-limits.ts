export interface TimeLimit {
    id: string;
    domain: string;
    minutes: number;
    /** When the limit was added; missing on limits from earlier versions. */
    createdAt?: number;
    /** A looser value that waits for the next day; `minutes: null` removes the limit. */
    next?: { from: string; minutes: number | null };
}

export interface UsageLedger {
    /** Local calendar day (YYYY-MM-DD) the minutes belong to. */
    date: string;
    minutes: Record<string, number>;
}

/** The limited sites in use since `at`. */
export interface TrackingCursor {
    at: number;
    domains: string[];
}

export const timeLimitsItem = storage.defineItem<TimeLimit[]>('local:time_limits', { fallback: [] });

export const usageItem = storage.defineItem<UsageLedger>('local:usage_today', {
    fallback: { date: '', minutes: {} },
});

export const TRACKING_PERIOD_MINUTES = 0.5;

// A longer gap between two ticks means the machine slept or the browser was closed, not usage.
const MAX_CREDITED_GAP_MS = 2 * 60_000;

// Time to correct a typo in a new limit before it can only be loosened for the next day.
const CORRECTION_PERIOD_MS = 5 * 60_000;

export function normalizeDomain(domain: string): string {
    return domain
        .trim()
        .toLowerCase()
        .replace(/^www\./, '')
        .replace(/\.$/, '');
}

// Older builds saved inputs like "instagram.com/" verbatim. Keep that key for today's usage.
function limitHost(domain: string): string {
    return /[/:?#]/.test(domain) ? (parseDomainInput(domain) ?? domain) : normalizeDomain(domain);
}

/** True if `hostname` is `limitDomain` or one of its subdomains. */
export function matchesDomain(hostname: string, limitDomain: string): boolean {
    const visited = normalizeDomain(hostname);
    const limit = limitHost(limitDomain);
    return visited === limit || visited.endsWith(`.${limit}`);
}

export function getDomainFromUrl(url: string): string | null {
    try {
        const { protocol, hostname } = new URL(url);
        if (protocol !== 'http:' && protocol !== 'https:') return null;
        return normalizeDomain(hostname);
    } catch {
        return null;
    }
}

/** Accepts "reddit.com", "www.Reddit.com" or a full URL; returns the bare domain or null. */
export function parseDomainInput(input: string): string | null {
    const trimmed = input.trim();
    if (!trimmed) return null;

    const domain = getDomainFromUrl(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
    return domain?.includes('.') ? domain : null;
}

export function localDateKey(date: Date = new Date()): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

/** The limits in force on `today`, with changes that have become due applied. */
export function currentLimits(stored: readonly TimeLimit[], today: string = localDateKey()): TimeLimit[] {
    return stored.flatMap(({ next, ...limit }) => {
        if (!next) return [limit];
        if (next.from > today) return [{ ...limit, next }];
        return next.minutes === null ? [] : [{ ...limit, minutes: next.minutes }];
    });
}

/**
 * Adds or changes the limit for a domain; `minutes: null` removes it. Loosening a limit waits until the
 * next day, because a limit that can be lifted at the moment it applies does not limit anything.
 */
export function changeLimit(
    stored: readonly TimeLimit[],
    domain: string,
    minutes: number | null,
    now: number = Date.now(),
): TimeLimit[] {
    const limits = currentLimits(stored, localDateKey(new Date(now)));
    const host = limitHost(domain);
    const existing =
        limits.find((limit) => limit.domain === domain) ?? limits.find((limit) => limitHost(limit.domain) === host);
    if (!existing) {
        return minutes === null ? limits : [...limits, { id: crypto.randomUUID(), domain, minutes, createdAt: now }];
    }

    const isLooser = minutes === null || minutes > existing.minutes;
    const canCorrect = existing.createdAt !== undefined && now - existing.createdAt < CORRECTION_PERIOD_MS;
    if (isLooser && !canCorrect) {
        const next = { from: nextDateKey(now), minutes };
        return limits.map((limit) => (limit === existing ? { ...limit, next } : limit));
    }

    if (minutes === null) return limits.filter((limit) => limit !== existing);
    return limits.map((limit) => (limit === existing ? { ...limit, minutes, next: undefined } : limit));
}

function nextDateKey(now: number): string {
    const date = new Date(now);
    return localDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1));
}

/** Every limit that covers the host: a subdomain can have its own next to the one of its parent. */
export function findLimits(limits: readonly TimeLimit[], hostname: string): TimeLimit[] {
    return limits.filter((limit) => matchesDomain(hostname, limit.domain));
}

export function usedMinutes(ledger: UsageLedger, domain: string, today: string = localDateKey()): number {
    return ledger.date === today ? (ledger.minutes[domain] ?? 0) : 0;
}

export function isOverLimit(ledger: UsageLedger, limit: TimeLimit, today: string = localDateKey()): boolean {
    return usedMinutes(ledger, limit.domain, today) >= limit.minutes;
}

/** Credits the time since `cursor` to each of its domains, starting a fresh ledger on a new day. */
export function recordUsage(ledger: UsageLedger, cursor: TrackingCursor | null, now: number): UsageLedger {
    const date = new Date(now);
    const today = localDateKey(date);
    const minutes = ledger.date === today ? { ...ledger.minutes } : {};

    if (cursor) {
        const elapsed = now - cursor.at;
        if (elapsed > 0 && elapsed <= MAX_CREDITED_GAP_MS) {
            const elapsedToday = Math.min(elapsed, now - date.setHours(0, 0, 0, 0));
            for (const domain of cursor.domains) {
                minutes[domain] = (minutes[domain] ?? 0) + elapsedToday / 60_000;
            }
        }
    }

    return { date: today, minutes };
}
