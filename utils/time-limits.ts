export interface TimeLimit {
    id: string;
    domain: string;
    minutes: number;
}

export interface UsageLedger {
    /** Local calendar day (YYYY-MM-DD) the minutes belong to. */
    date: string;
    minutes: Record<string, number>;
}

export interface TrackingCursor {
    at: number;
    domain: string;
}

export const timeLimitsItem = storage.defineItem<TimeLimit[]>('local:time_limits', { fallback: [] });

export const usageItem = storage.defineItem<UsageLedger>('local:usage_today', {
    fallback: { date: '', minutes: {} },
});

export const TRACKING_PERIOD_MINUTES = 0.5;

// A longer gap between two ticks means the machine slept or the browser was closed, not usage.
const MAX_CREDITED_GAP_MS = 2 * 60_000;

export function normalizeDomain(domain: string): string {
    return domain
        .trim()
        .toLowerCase()
        .replace(/^www\./, '');
}

/** True if `hostname` is `limitDomain` or one of its subdomains. */
export function matchesDomain(hostname: string, limitDomain: string): boolean {
    const visited = normalizeDomain(hostname);
    const limit = normalizeDomain(limitDomain);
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

export function findLimit(limits: readonly TimeLimit[], hostname: string): TimeLimit | undefined {
    return limits.find((limit) => matchesDomain(hostname, limit.domain));
}

export function usedMinutes(ledger: UsageLedger, domain: string, today: string = localDateKey()): number {
    return ledger.date === today ? (ledger.minutes[domain] ?? 0) : 0;
}

export function isOverLimit(ledger: UsageLedger, limit: TimeLimit, today: string = localDateKey()): boolean {
    return usedMinutes(ledger, limit.domain, today) >= limit.minutes;
}

/** Credits the time since `cursor` to the cursor's domain, starting a fresh ledger on a new day. */
export function recordUsage(ledger: UsageLedger, cursor: TrackingCursor | null, now: number): UsageLedger {
    const today = localDateKey(new Date(now));
    const minutes = ledger.date === today ? { ...ledger.minutes } : {};

    if (cursor) {
        const elapsed = now - cursor.at;
        if (elapsed > 0 && elapsed <= MAX_CREDITED_GAP_MS) {
            minutes[cursor.domain] = (minutes[cursor.domain] ?? 0) + elapsed / 60_000;
        }
    }

    return { date: today, minutes };
}
