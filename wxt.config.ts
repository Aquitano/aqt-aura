import { defineConfig } from 'wxt';

export default defineConfig({
    modules: ['@wxt-dev/module-react'],
    manifest: {
        // Sites are reached only through content script matches; the all-sites overlay enforces time limits.
        permissions: ['storage', 'unlimitedStorage', 'tabs', 'alarms'],
        name: 'AQT Aura',
        description: 'AQT Aura - Reclaim your digital space.',
        version: '1.0.0',
    },
});
