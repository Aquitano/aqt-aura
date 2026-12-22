import {
    currentLimits,
    findLimits,
    getDomainFromUrl,
    isOverLimit,
    timeLimitsItem,
    usageItem,
} from '@/utils/time-limits';

const url = new URLSearchParams(location.search).get('url') ?? '';
const domain = getDomainFromUrl(url);

document.getElementById('close')?.addEventListener('click', () => {
    void browser.tabs.getCurrent().then((tab) => {
        if (tab?.id !== undefined) void browser.tabs.remove(tab.id);
    });
});

/** Shows why the site is blocked, or returns to it once the limit no longer applies. */
async function update(): Promise<void> {
    if (!domain) return;
    const [limits, usage] = await Promise.all([timeLimitsItem.getValue(), usageItem.getValue()]);
    const limit = findLimits(currentLimits(limits), domain).find((candidate) => isOverLimit(usage, candidate));
    if (!limit) {
        location.replace(url);
        return;
    }
    const message = document.getElementById('message');
    if (message) {
        const minutes = limit.minutes === 1 ? '1 minute' : `${limit.minutes} minutes`;
        message.textContent = `You have used your ${minutes} on ${limit.domain} today. It opens again tomorrow.`;
    }
}

timeLimitsItem.watch(() => void update());
// The tab may still be open the next day.
document.addEventListener('visibilitychange', () => void update());
window.addEventListener('focus', () => void update());
void update();
