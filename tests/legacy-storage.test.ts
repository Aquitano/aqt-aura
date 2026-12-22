import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { migrateLegacyStorage } from '@/utils/legacy-storage';
import { localDateKey, timeLimitsItem, usageItem } from '@/utils/time-limits';
import { youtubeTogglesItem } from '@/utils/youtube';

describe('migrateLegacyStorage', () => {
    beforeEach(() => {
        fakeBrowser.reset();
    });

    it('moves legacy keys to the current items and removes them', async () => {
        const limits = [{ id: '1', domain: 'youtube.com', minutes: 30 }];
        await fakeBrowser.storage.local.set({
            youtube_elements: [
                { id: 'logo', checked: true, selector: '//ytd-topbar-logo-renderer' },
                { id: 'ads', checked: false },
                { checked: true },
            ],
            'local:time_limits': limits,
            'local:daily_usage': { 'youtube.com': 12 },
            'local:last_reset_date': new Date().toLocaleDateString(),
        });

        await migrateLegacyStorage();

        expect(await youtubeTogglesItem.getValue()).toEqual({ logo: true });
        expect(await timeLimitsItem.getValue()).toEqual(limits);
        expect(await usageItem.getValue()).toEqual({ date: localDateKey(), minutes: { 'youtube.com': 12 } });
        expect(await fakeBrowser.storage.local.get(null)).toEqual({
            youtube_toggles: { logo: true },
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

    it('carries the removed related-tabs toggle over to video-tabs', async () => {
        await fakeBrowser.storage.local.set({ youtube_toggles: { ads: true, 'video-related-categories': true } });

        await migrateLegacyStorage();

        expect(await youtubeTogglesItem.getValue()).toEqual({ ads: true, 'video-tabs': true });
    });

    it('leaves current data alone when there is nothing to migrate', async () => {
        await youtubeTogglesItem.setValue({ ads: true });

        await migrateLegacyStorage();

        expect(await youtubeTogglesItem.getValue()).toEqual({ ads: true });
    });
});
