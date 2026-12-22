import { defineConfig } from 'wxt';

export default defineConfig({
    modules: ['@wxt-dev/module-react'],
    manifest: ({ browser }) => ({
        // Sites are reached only through content script matches; the all-sites overlay enforces time limits.
        permissions: ['storage', 'unlimitedStorage', 'tabs', 'alarms'],
        name: 'AQT Aura',
        description: 'AQT Aura - Reclaim your digital space.',
        // The YouTube hide rules rely on CSS :has(); older browsers would silently ignore them.
        ...(browser === 'firefox'
            ? { browser_specific_settings: { gecko: { strict_min_version: '121.0' } } }
            : { minimum_chrome_version: '105' }),
    }),
});
