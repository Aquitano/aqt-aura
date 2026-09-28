export const PAGE_TYPES = {
    HOME: 'home',
    SUBSCRIPTIONS: 'subscriptions',
    VIDEO: 'video',
    SEARCH: 'search',
    TRENDING: 'trending',
    DOWNLOADS: 'downloads',
    CHANNEL: 'channel',
} as const;

export type PageType = (typeof PAGE_TYPES)[keyof typeof PAGE_TYPES];

/** Enabled YouTube tweaks by element id; absent means off. */
export type YoutubeToggles = Record<string, boolean>;

export const youtubeTogglesItem = storage.defineItem<YoutubeToggles>('local:youtube_toggles', { fallback: {} });

export const YOUTUBE_CATEGORIES = ['Home', 'Shorts', 'Video Player', 'Header', 'Sidebar', 'General', 'Other'] as const;

export type YoutubeCategory = (typeof YOUTUBE_CATEGORIES)[number];

export interface StyleRule {
    readonly css: string;
    readonly property: string;
    readonly value: string;
}

/**
 * A user-toggleable tweak. Entries without css, xpath or extraRules are behaviors implemented in the
 * content script (redirect-shorts, pause-channel-trailer).
 */
export interface YoutubeElement {
    readonly id: string;
    readonly label: string;
    readonly category: YoutubeCategory;
    /** Pages the tweak applies to; empty means every page. */
    readonly pageTypes: readonly PageType[];
    /** Preferred: a stylesheet rule styles matches before they are painted and needs no DOM scanning. */
    readonly css?: string;
    /** Only for matches CSS cannot express (text content, position in document order). Always hides. */
    readonly xpath?: string;
    /** Declaration for `css` matches; defaults to `display: none`. */
    readonly property?: string;
    readonly value?: string;
    /** Rules for related elements, e.g. closing the gap a hidden sidebar leaves. */
    readonly extraRules?: readonly StyleRule[];
}

const CHANNEL_PATH = /^\/(@|channel\/|c\/|user\/)/;

export function getPageType(url: URL): PageType | null {
    const path = url.pathname;

    if (path === '/') return PAGE_TYPES.HOME;
    if (path === '/watch') return PAGE_TYPES.VIDEO;
    if (path === '/results') return PAGE_TYPES.SEARCH;
    if (path.startsWith('/feed/subscriptions')) return PAGE_TYPES.SUBSCRIPTIONS;
    if (path.startsWith('/feed/trending')) return PAGE_TYPES.TRENDING;
    if (path.startsWith('/feed/downloads')) return PAGE_TYPES.DOWNLOADS;
    if (CHANNEL_PATH.test(path)) return PAGE_TYPES.CHANNEL;
    return null;
}

export const YOUTUBE_ELEMENTS: readonly YoutubeElement[] = [
    // Header
    {
        id: 'logo',
        label: 'YouTube Logo',
        category: 'Header',
        pageTypes: [],
        css: 'ytd-topbar-logo-renderer',
    },
    {
        id: 'microphone-search',
        label: 'Microphone Icon',
        category: 'Header',
        pageTypes: [],
        css: '[id="voice-search-button"]',
    },
    {
        id: 'create',
        label: 'Create (Plus) Icon',
        category: 'Header',
        pageTypes: [],
        css: 'div[id="buttons"][class*="ytd-masthead"] > ytd-button-renderer',
    },
    {
        id: 'notification-button',
        label: 'Notifications Icon',
        category: 'Header',
        pageTypes: [],
        css: 'ytd-notification-topbar-button-renderer',
    },
    {
        id: 'profile-sign-out',
        label: 'Sign Out Button (Profile)',
        category: 'Header',
        pageTypes: [],
        css: 'ytd-compact-link-renderer > a[href="/logout"]',
    },

    // Home
    {
        id: 'scheduled-videos',
        label: 'Scheduled Videos',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(ytd-thumbnail-overlay-time-status-renderer[overlay-style="UPCOMING"])',
    },
    {
        id: 'live-videos',
        label: 'Live Videos (Livestreams)',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(div[id="meta"] > ytd-badge-supported-renderer:not([hidden]))',
    },
    {
        id: 'tabs',
        label: 'Tabs / Topic Chips',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: '*:has(> ytd-feed-filter-chip-bar-renderer[component-style="FEED_FILTER_CHIP_BAR_STYLE_TYPE_DEFAULT"])',
        extraRules: [{ css: '#frosted-glass', property: 'height', value: '56px' }],
    },
    {
        id: 'home-posts',
        label: 'Community Posts',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(ytd-post-renderer)',
    },
    {
        id: 'home-shorts',
        label: 'Shorts Section',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(ytm-shorts-lockup-view-model)',
    },
    {
        id: 'home-news',
        label: 'Breaking News',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:not(:has(ytm-shorts-lockup-view-model)):not(:has(div[class*="button-container"]:not([hidden]) svg path[d="m18 9.28-6.35 6.35-6.37-6.35.72-.71 5.64 5.65 5.65-5.65z"])), ytd-rich-section-renderer:has(a[href="/feed/news_destination"])',
    },
    {
        id: 'home-trending',
        label: 'Trending Shelf',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(div[class*="button-container"]:not([hidden]) svg path[d="m18 9.28-6.35 6.35-6.37-6.35.72-.71 5.64 5.65 5.65-5.65z"])',
    },
    {
        id: 'home-playables',
        label: 'Playables',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(a[href*="/playables"])',
    },
    {
        id: 'home-primetime-movies',
        label: 'Primetime Movies',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(a[href="/feed/storefront"])',
    },
    {
        id: 'playlist-mix',
        label: 'Mix Playlists',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(ytd-playlist-thumbnail:not([hidden])), ytd-rich-item-renderer:has(a[href*="start_radio=1"])',
    },
    {
        id: 'podcast-playlist',
        label: 'Podcasts',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(a[href*="pp="])',
    },
    {
        id: 'viewed-videos',
        label: 'Fully Viewed Videos',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(div[id="progress"][style*="width: 100%"])',
    },
    {
        id: 'partially-viewed-videos',
        label: 'Partially Viewed Videos',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(ytd-thumbnail:not([is-live-video]) div[id="progress"])',
    },
    {
        id: 'members-only',
        label: 'Members Only Content',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(svg path[d="M8 1C4.13 1 1 4.13 1 8s3.13 7 7 7 7-3.13 7-7-3.13-7-7-7Zm2.47 10.5L7.99 9.94 5.5 11.5l.67-2.97L4 6.5l2.87-.22L8.01 3.5l1.12 2.78L12 6.5 9.82 8.53l.65 2.97Z"])',
    },
    {
        id: 'all-videos',
        label: 'Hide All Videos (Home Feed)',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: '[page-subtype="home"] > div[id="primary"]',
    },

    // Sidebar
    {
        id: 'sidebar',
        label: 'Sidebar (Drawer)',
        category: 'Sidebar',
        pageTypes: [],
        css: 'tp-yt-app-drawer, ytd-mini-guide-renderer, yt-icon-button[id="guide-button"]',
        extraRules: [
            {
                css: 'ytd-app[guide-persistent-and-visible] ytd-page-manager.ytd-app',
                property: 'margin-left',
                value: '0',
            },
        ],
    },
    {
        id: 'home-btn',
        label: 'Home Button',
        category: 'Sidebar',
        pageTypes: [],
        css: ':is(ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer):has(> a[href="/"])',
    },
    {
        id: 'shorts-sidebar',
        label: 'Shorts Button',
        category: 'Sidebar',
        pageTypes: [],
        css: ':is(ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer):has(> a[title="Shorts"], > a[title="YouTube Shorts"])',
    },

    // Shorts
    {
        id: 'redirect-shorts',
        label: 'Redirect Shorts to Normal Player',
        category: 'Shorts',
        pageTypes: [],
    },
    {
        id: 'hide-shorts-everywhere',
        label: 'Hide Shorts Everywhere (Grid/Feed)',
        category: 'Shorts',
        pageTypes: [],
        css: ':is(ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-rich-shelf-renderer, ytm-pivot-bar-item-renderer):has(a[href^="/shorts/"]), ytd-reel-shelf-renderer',
    },

    // Sidebar
    {
        id: 'subscriptions-btn',
        label: 'Subscriptions Button',
        category: 'Sidebar',
        pageTypes: [],
        css: ':is(ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer):has(> a[href="/feed/subscriptions"])',
    },
    {
        id: 'you-btn',
        label: 'You / Library Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'div[id="header"] > ytd-guide-entry-renderer:has(> a[href="/feed/you"]), ytd-mini-guide-entry-renderer:has(> a[href="/feed/you"])',
    },
    {
        id: 'playlists-btn',
        label: 'Playlists Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/playlists"])',
    },
    {
        id: 'your-videos-btn',
        label: 'Your Videos Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href^="https://studio.youtube.com/channel"])',
    },
    {
        id: 'your-movies-and-tv',
        label: 'Your Movies & TV',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/storefront?bp=ogUCKAQ%3D"])',
    },
    {
        id: 'your-podcasts',
        label: 'Your Podcasts',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/podcasts"])',
    },
    {
        id: 'watch-later-btn',
        label: 'Watch Later Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/playlist?list=WL"])',
    },
    {
        id: 'courses',
        label: 'Your Courses',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/courses"])',
    },
    {
        id: 'liked-videos-btn',
        label: 'Liked Videos Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/playlist?list=LL"])',
    },
    {
        id: 'clips-btn',
        label: 'My Clips Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/clips"])',
    },
    {
        id: 'downloads-btn',
        label: 'Downloads Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'div[id="section-items"] > ytd-guide-downloads-entry-renderer, ytd-mini-guide-entry-renderer:has(> a[href="/feed/downloads"])',
    },
    {
        id: 'trending-btn',
        label: 'Trending Button',
        category: 'Sidebar',
        pageTypes: [],
        css: ':is(ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer):has(> a[href="/feed/trending"])',
    },
    {
        id: 'subscriptions-panel',
        label: 'Subscriptions List Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-section-renderer:not(:has(a[href="/"])):has(a[href="/feed/subscriptions"]) :is(ytd-guide-entry-renderer:not(:has(a[href="/feed/subscriptions"])), ytd-guide-collapsible-entry-renderer)',
    },
    {
        id: 'subscriptions-panel-new-indicator',
        label: 'Subs New Indicator',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer[line-end-style="dot"] div[id="newness-dot"]',
    },
    {
        id: 'explore-panel',
        label: 'Explore Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-section-renderer:nth-of-type(4)',
    },
    {
        id: 'more-from-youtube-panel',
        label: 'More From YouTube Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-section-renderer:nth-of-type(5)',
    },
    {
        id: 'settings-panel',
        label: 'Settings Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-section-renderer:nth-of-type(6)',
    },
    {
        id: 'footer',
        label: 'Footer (Copyright)',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-renderer > div[id="footer"]',
    },

    // General
    {
        id: 'ads',
        label: 'Hide Ad Slots',
        category: 'General',
        pageTypes: [],
        css: 'ytd-rich-item-renderer:has(ytd-ad-slot-renderer), [id="player-ads"], *:has(> ytd-banner-promo-renderer), div[id="masthead-ad"]',
    },
    {
        id: 'video-previews',
        label: 'Video Previews (Hover)',
        category: 'General',
        pageTypes: [],
        css: 'div[id="video-preview"], div[id="mouseover-overlay"]',
    },
    {
        id: 'video-thumbnails',
        label: 'Hide Thumbnails',
        category: 'General',
        pageTypes: [],
        css: 'div[id="thumbnail"], yt-collection-thumbnail-view-model',
    },
    {
        id: 'video-thumbnails-blur',
        label: 'Blur Thumbnails',
        category: 'General',
        pageTypes: [],
        css: 'ytd-thumbnail yt-image, ytd-playlist-thumbnail, yt-thumbnail-view-model',
        property: 'filter',
        value: 'blur(10px)',
    },
    {
        id: 'video-meta-data',
        label: 'Meta Data (Views, Date)',
        category: 'General',
        pageTypes: [],
        css: 'div[id="metadata-line"]',
    },
    {
        id: 'lowercase-title',
        label: 'Lowercase Titles',
        category: 'General',
        pageTypes: [],
        css: 'ytd-watch-metadata div[id="title"], [id="video-title"]',
        property: 'text-transform',
        value: 'lowercase',
    },
    {
        id: 'download-badge',
        label: 'Download Badge',
        category: 'General',
        pageTypes: [PAGE_TYPES.DOWNLOADS],
        xpath: "//p[text()[contains(., 'Downloaded')]]",
    },

    // Video Player
    {
        id: 'video-title',
        label: 'Video Title',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="above-the-fold"] > div[id="title"]',
    },
    {
        id: 'video-subscribers',
        label: 'Subscriber Count',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        xpath: "(//div[@id='upload-info'])[1]/yt-formatted-string",
    },
    {
        id: 'video-subscribe-button',
        label: 'Subscribe Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-shape[id="subscribe-button-shape"]',
    },
    {
        id: 'video-subscribed-button',
        label: 'Subscribed Notification Bell',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="notification-preference-button"]',
    },
    {
        id: 'video-join-button',
        label: 'Join Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="sponsor-button"]',
    },
    {
        id: 'video-likes-dislikes',
        label: 'Likes / Dislikes',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'segmented-like-dislike-button-view-model:has(button[aria-label*="like this video"])',
    },
    {
        id: 'video-share',
        label: 'Share Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-view-model:has(button[aria-label="Share"])',
    },
    {
        id: 'video-download',
        label: 'Download Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-download-button-renderer',
    },
    {
        id: 'video-thanks',
        label: 'Thanks Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-view-model:has(button[aria-label="Thanks"])',
    },
    {
        id: 'video-save',
        label: 'Save Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-view-model:has(button[aria-label="Save to playlist"])',
    },
    {
        id: 'video-clip',
        label: 'Clip Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-view-model:has(button[aria-label="Clip"])',
    },
    {
        id: 'video-collapsed-buttons',
        label: 'More Options (Three Dots)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-shape:has(button[aria-label="More actions"])',
    },
    {
        id: 'video-description',
        label: 'Description Box',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div:has(> div[id="description-inner"])',
    },
    {
        id: 'video-views',
        label: 'View Count',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="view-count"], yt-formatted-string[id="info"] > span:nth-of-type(-n+2)',
    },
    {
        id: 'video-people-mentioned-description',
        label: 'People Mentioned (Desc)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-video-attributes-section-view-model',
    },
    {
        id: 'video-chapters-description',
        label: 'Chapters (Desc)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-horizontal-card-list-renderer[class*="ytd-structured-description-content-renderer"]',
    },
    {
        id: 'video-transcription-description',
        label: 'Transcript (Desc)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-video-description-transcript-section-renderer',
    },
    {
        id: 'video-channel-links-description',
        label: 'Channel Links  (Desc)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-video-description-infocards-section-renderer',
    },
    {
        id: 'video-live-chat-replay',
        label: 'Live Chat Replay',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="teaser-carousel"]',
    },
    {
        id: 'video-summary-ai-generated',
        label: 'AI Summary',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="expandable-metadata"]',
    },
    {
        id: 'video-comments',
        label: 'Comments',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-comments[id="comments"]',
    },
    {
        id: 'video-comments-avatars',
        label: 'Comment Avatars',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-comments[id="comments"] div[id="author-thumbnail"] > a',
    },
    {
        id: 'video-comments-replies',
        label: 'Comment Replies',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-comments[id="comments"] div[id="replies"]',
    },
    {
        id: 'video-categories-games',
        label: 'Game/Category Cards',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '*:has(> * > ytd-rich-metadata-row-renderer)',
    },
    {
        id: 'video-offer-module',
        label: 'Offer Module (Merch)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="offer-module"]',
    },
    {
        id: 'video-tabs',
        label: 'Related Video Tabs',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-related-chip-cloud-renderer',
    },
    {
        id: 'video-related-categories',
        label: 'Hide Categories of Related Videos',
        category: 'Video Player',
        pageTypes: [],
        css: '#related yt-related-chip-cloud-renderer',
    },
    {
        id: 'video-related-infinite-scroll',
        label: 'Disable Infinite Related Videos Scrolling',
        category: 'Video Player',
        pageTypes: [],
        css: '#related ytd-continuation-item-renderer',
    },
    {
        id: 'video-suggested-videos',
        label: 'Related Videos (Sidebar)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-item-section-renderer[class*="watch-next"]:has(> div[id="contents"])',
    },
    {
        id: 'video-suggested-videos-new-badge',
        label: "'New' Badge in Sidebar",
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-compact-video-renderer div > ytd-badge-supported-renderer:has(div[class*="badge"])',
    },
    {
        id: 'video-suggested-shorts',
        label: 'Shorts in Sidebar',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-item-section-renderer[class*="watch-next"]:has(> div[id="contents"]) ytd-reel-shelf-renderer',
    },
    {
        id: 'video-end-screen',
        label: 'End Screen Suggestions',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[class*="ytp-endscreen-content"]',
    },
    {
        id: 'video-shorts-description',
        label: 'Shorts in Description',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-structured-description-content-renderer ytd-reel-shelf-renderer',
    },
    {
        id: 'stream-show-chat',
        label: 'Show/Hide Chat Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="show-hide-button"]',
    },
    {
        id: 'video-settings-playback-speed',
        label: 'Playback Speed Option',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[role="menuitem"]:has(svg path[d="M10,8v8l6-4L10,8L10,8z M6.3,5L5.7,4.2C7.2,3,9,2.2,11,2l0.1,1C9.3,3.2,7.7,3.9,6.3,5z            M5,6.3L4.2,5.7C3,7.2,2.2,9,2,11 l1,.1C3.2,9.3,3.9,7.7,5,6.3z            M5,17.7c-1.1-1.4-1.8-3.1-2-4.8L2,13c0.2,2,1,3.8,2.2,5.4L5,17.7z            M11.1,21c-1.8-0.2-3.4-0.9-4.8-2 l-0.6,.8C7.2,21,9,21.8,11,22L11.1,21z            M22,12c0-5.2-3.9-9.4-9-10l-0.1,1c4.6,.5,8.1,4.3,8.1,9s-3.5,8.5-8.1,9l0.1,1 C18.2,21.5,22,17.2,22,12z"])',
    },
    {
        id: 'video-settings-sleep-timer',
        label: 'Sleep Timer Option',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[role="menuitem"]:has(svg path[d="M16.67,4.31C19.3,5.92,21,8.83,21,12c0,4.96-4.04,9-9,9c-2.61,0-5.04-1.12-6.72-3.02C5.52,17.99,5.76,18,6,18 c6.07,0,11-4.93,11-11C17,6.08,16.89,5.18,16.67,4.31 M14.89,2.43C15.59,3.8,16,5.35,16,7c0,5.52-4.48,10-10,10 c-1,0-1.97-0.15-2.89-0.43C4.77,19.79,8.13,22,12,22c5.52,0,10-4.48,10-10C22,7.48,19,3.67,14.89,2.43L14.89,2.43z M12,6H6v1h4.5 L6,10.99v0.05V12h6v-1H7.5L12,7.01V6.98V6L12,6z"])',
    },
    {
        id: 'video-progress-bar-dot',
        label: 'Progress Bar Dot',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[class="ytp-scrubber-container"]',
    },
    {
        id: 'youtube-progress-bar',
        label: 'Neon Red Progress Bar',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[class*="ytp-play-progress"]',
        property: 'background',
        value: '#F03',
    },

    // Other
    {
        id: 'subscriptions-shorts',
        label: 'Shorts in Subscriptions',
        category: 'Other',
        pageTypes: [PAGE_TYPES.SUBSCRIPTIONS],
        css: 'ytd-rich-section-renderer:has(> * > ytd-rich-shelf-renderer), ytd-rich-shelf-renderer',
    },
    {
        id: 'search-shorts',
        label: 'Shorts in Search',
        category: 'Other',
        pageTypes: [PAGE_TYPES.SEARCH],
        css: 'ytd-reel-shelf-renderer',
    },
    {
        id: 'search-people-also-searched',
        label: 'People Also Searched',
        category: 'Other',
        pageTypes: [PAGE_TYPES.SEARCH],
        css: 'div[id="contents"] > ytd-horizontal-card-list-renderer',
    },
    {
        id: 'trending-shorts',
        label: 'Shorts in Trending',
        category: 'Other',
        pageTypes: [PAGE_TYPES.TRENDING],
        css: 'ytd-video-renderer:has(a[href*="/shorts"])',
    },
    {
        id: 'pause-channel-trailer',
        label: 'Pause Channel Trailer',
        category: 'Other',
        pageTypes: [PAGE_TYPES.CHANNEL],
    },
];
