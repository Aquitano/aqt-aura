import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { migrateLegacyStorage, timeLimitsItem, usageItem } from '@/utils/storage';
import { localDateKey } from '@/utils/time-limits';

describe('migrateLegacyStorage', () => {
    beforeEach(() => {
        fakeBrowser.reset();
    });

    it('moves legacy keys to the current items and removes them', async () => {
        const limits = [{ id: '1', domain: 'youtube.com', minutes: 30 }];
        await fakeBrowser.storage.local.set({
            'local:time_limits': limits,
            'local:daily_usage': { 'youtube.com': 12 },
            'local:last_reset_date': new Date().toLocaleDateString(),
        });

        await migrateLegacyStorage();

        expect(await timeLimitsItem.getValue()).toEqual(limits);
        expect(await usageItem.getValue()).toEqual({ date: localDateKey(), minutes: { 'youtube.com': 12 } });
        expect(await fakeBrowser.storage.local.get(null)).toEqual({
            time_limits: limits,
            usage_today: { date: localDateKey(), minutes: { 'youtube.com': 12 } },
        });
    });

    it('drops usage recorded on an earlier day', async () => {
        await fakeBrowser.storage.local.set({
            'local:daily_usage': { 'youtube.com': 12 },
            'local:last_reset_date': '1/1/2000',
        });

        await migrateLegacyStorage();

        expect(await usageItem.getValue()).toEqual(usageItem.fallback);
        expect(await fakeBrowser.storage.local.get(null)).toEqual({});
    });

    it('leaves current data alone when there is nothing to migrate', async () => {
        await timeLimitsItem.setValue([{ id: '1', domain: 'reddit.com', minutes: 10 }]);

        await migrateLegacyStorage();

        expect(await timeLimitsItem.getValue()).toEqual([{ id: '1', domain: 'reddit.com', minutes: 10 }]);
    });
});
