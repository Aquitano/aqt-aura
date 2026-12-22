import { defineConfig } from 'wxt';

export default defineConfig({
    modules: ['@wxt-dev/module-react'],
    manifest: ({ browser }) => ({
        // All-sites access comes from the time-limit overlay, which is registered at runtime for limited sites.
        permissions: ['storage', 'unlimitedStorage', 'tabs', 'alarms', 'scripting'],
        name: 'AQT Aura',
        description: 'AQT Aura - Reclaim your digital space.',
        // The YouTube hide rules rely on CSS :has(); older browsers would silently ignore them.
        ...(browser === 'firefox'
            ? { browser_specific_settings: { gecko: { strict_min_version: '121.0' } } }
            : { minimum_chrome_version: '105' }),
    }),
});
