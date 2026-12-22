import { defineConfig } from 'wxt';

export default defineConfig({
    modules: ['@wxt-dev/module-react'],
    manifest: ({ browser }) => ({
        permissions: ['storage', 'unlimitedStorage', 'tabs', 'alarms', 'scripting'],
        // Lets the background restart the YouTube script in open tabs after an update.
        host_permissions: ['*://www.youtube.com/*', '*://m.youtube.com/*'],
        name: 'AQT Aura',
        description: 'AQT Aura - Reclaim your digital space.',
        // The YouTube hide rules rely on CSS :has(); older browsers would silently ignore them.
        ...(browser === 'firefox'
            ? { browser_specific_settings: { gecko: { strict_min_version: '121.0' } } }
            : { minimum_chrome_version: '105' }),
    }),
});
