import { afterEach, assert, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import background from '@/entrypoints/background';
import { timeLimitsItem, usageItem } from '@/utils/time-limits';

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    fakeBrowser.reset();
});

it('blocks a returning Instagram tab as soon as the remaining seconds run out', async () => {
    vi.useFakeTimers({ now: new Date(2026, 8, 28, 12) });
    await fakeBrowser.windows.create({ focused: true });
    vi.spyOn(fakeBrowser.windows, 'getLastFocused').mockImplementation(fakeBrowser.windows.getCurrent);
    await timeLimitsItem.setValue([{ id: 'ig', domain: 'instagram.com', minutes: 1 }]);
    await usageItem.setValue({ date: '2026-09-28', minutes: { 'instagram.com': 55 / 60 } });
    const url = 'https://www.instagram.com/reels/123/';
    const { id } = await fakeBrowser.tabs.create({ active: true, url });
    assert.isDefined(id);
    background.main();

    await vi.advanceTimersByTimeAsync(2_000);
    await fakeBrowser.tabs.update(id, { url: 'https://example.com/' });
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await fakeBrowser.tabs.get(id)).url).toBe('https://example.com/');

    await fakeBrowser.tabs.update(id, { url });
    await vi.advanceTimersByTimeAsync(2_900);
    expect((await fakeBrowser.tabs.get(id)).url).toBe(url);
    // The browser must also be able to wake a worker which has lost its in-memory timer.
    const wakeups = await fakeBrowser.alarms.getAll();
    expect(wakeups.some(({ scheduledTime }) => scheduledTime === Date.now() + 100)).toBe(true);
    await vi.advanceTimersByTimeAsync(200);
    expect((await fakeBrowser.tabs.get(id)).url).toBe(
        `${fakeBrowser.runtime.getURL('/blocked.html')}?${new URLSearchParams({ url })}`,
    );
    expect(await fakeBrowser.alarms.getAll()).toHaveLength(0);
});

it('resumes saved usage on worker startup and blocks every matching tab', async () => {
    vi.useFakeTimers({ now: new Date(2026, 8, 28, 12) });
    const domain = 'instagram.com/';
    await timeLimitsItem.setValue([{ id: 'ig', domain, minutes: 1 }]);
    await usageItem.setValue({ date: '2026-09-28', minutes: { [domain]: 0.5 } });
    await fakeBrowser.storage.session.set({ tracking_cursor: { at: Date.now() - 30_000, domains: [domain] } });
    const urls = ['https://www.instagram.com/', 'https://m.instagram.com/reels/'];
    for (const url of [...urls, 'https://notinstagram.com/']) await fakeBrowser.tabs.create({ url });

    background.main();
    await vi.advanceTimersByTimeAsync(0);

    const open = (await fakeBrowser.tabs.query({})).map(({ url }) => url);
    for (const url of urls) {
        expect(open).toContain(`${fakeBrowser.runtime.getURL('/blocked.html')}?${new URLSearchParams({ url })}`);
    }
    expect(open).toContain('https://notinstagram.com/');
});
