export const PAGE_TYPES = {
    HOME: 'home',
    SUBSCRIPTIONS: 'subscriptions',
    VIDEO: 'video',
    SEARCH: 'search',
    DOWNLOADS: 'downloads',
    CHANNEL: 'channel',
} as const;

export type PageType = (typeof PAGE_TYPES)[keyof typeof PAGE_TYPES];

/** Enabled YouTube tweaks by element id; absent means off. */
export type YoutubeToggles = Record<string, boolean>;

export const youtubeTogglesItem = storage.defineItem<YoutubeToggles>('local:youtube_toggles', { fallback: {} });

export const YOUTUBE_CATEGORIES = [
    'Home',
    'Shorts',
    'Video Player',
    'Skip Segments',
    'Header',
    'Sidebar',
    'General',
    'Other',
] as const;

export type YoutubeCategory = (typeof YOUTUBE_CATEGORIES)[number];

export interface StyleRule {
    readonly css: string;
    readonly property: string;
    readonly value: string;
}

/**
 * A user-toggleable tweak. Some also have, or only are, a behavior in utils/youtube-behaviors.ts
 * (redirect-shorts, pause-channel-trailer, disable-autoplay, and closing panels hidden by their rule),
 * in utils/segment-skipper.ts (skip-*) or in utils/dislike-count.ts (show-dislikes).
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
        css: 'div[id="buttons"][class*="ytd-masthead"] > ytd-button-renderer:not(:has(a[href^="https://accounts.google.com"]))',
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
        css: 'ytd-rich-item-renderer:has(.ytBadgeShapeThumbnailLive)',
    },
    {
        id: 'tabs',
        label: 'Tabs / Topic Chips',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-grid-renderer > #header:has(ytd-feed-filter-chip-bar-renderer, chip-bar-view-model)',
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
        css: 'ytd-rich-section-renderer:has(a[href="/feed/news_destination"])',
    },
    {
        id: 'home-playables',
        label: 'Playables',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(a[href*="/playables"], ytd-mini-game-card-view-model)',
    },
    {
        id: 'home-primetime-movies',
        label: 'Primetime Movies',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(a[href^="/feed/storefront"])',
    },
    {
        id: 'playlist-mix',
        label: 'Mix Playlists',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(a[href*="start_radio=1"])',
    },
    {
        id: 'podcast-playlist',
        label: 'Podcasts',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        xpath: "//ytd-rich-item-renderer[.//yt-lockup-view-model//a[normalize-space(.)='View full podcast']]",
    },
    {
        id: 'viewed-videos',
        label: 'Fully Viewed Videos',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(:is([class*="WatchedProgressBarSegment"], #progress):is([style*="width: 100%"], [style*="width:100%"]))',
    },
    {
        id: 'partially-viewed-videos',
        label: 'Partially Viewed Videos',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has([class*="WatchedProgressBarSegment"], ytd-thumbnail:not([is-live-video]) #progress)',
    },
    {
        id: 'members-only',
        label: 'Members Only Content',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(.ytBadgeShapeCommerce, .ytBadgeShapeMembership)',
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
        css: ':is(ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-rich-shelf-renderer, yt-lockup-view-model, ytm-pivot-bar-item-renderer):has(a[href^="/shorts/"]), :is(ytd-rich-section-renderer, grid-shelf-view-model):has(ytm-shorts-lockup-view-model), ytd-reel-shelf-renderer',
    },

    // Sidebar
    {
        id: 'subscriptions-btn',
        label: 'Subscriptions Button',
        category: 'Sidebar',
        pageTypes: [],
        css: ':is(ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer):has(> a[href="/feed/subscriptions"]), ytd-guide-collapsible-section-entry-renderer:has([id="header-entry"] > a[href="/feed/subscriptions"])',
    },
    {
        id: 'you-btn',
        label: 'You / Library Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:not([id="header-entry"]):has(> a[href="/feed/you"]), ytd-mini-guide-entry-renderer:has(> a[href="/feed/you"])',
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
        id: 'subscriptions-panel',
        label: 'Subscriptions List Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-section-renderer:not(:has(a[href="/"])):has(a[href="/feed/subscriptions"]) :is(ytd-guide-entry-renderer:not(:has(a[href="/feed/subscriptions"])), ytd-guide-collapsible-entry-renderer), ytd-guide-collapsible-section-entry-renderer:has([id="header-entry"] > a[href="/feed/subscriptions"]) :is([id="section-items-wrapper"], [id="expander-collapser-button"])',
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
        css: 'ytd-guide-section-renderer:not(:has(a[href="/"])):has(a[href^="/gaming"], a[href^="/podcasts"], a[href^="/playables"], a[href^="/feed/storefront?bp=ogUCKAU"], a[href^="/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ"], a[href^="/channel/UC4R8DWoMoI7CAwX8_LjQHig"]), ytd-guide-collapsible-section-entry-renderer ytd-guide-entry-renderer:has(> a[href^="/gaming"], > a[href^="/podcasts"], > a[href^="/playables"], > a[href^="/feed/storefront?bp=ogUCKAU"], > a[href^="/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ"], > a[href^="/channel/UC4R8DWoMoI7CAwX8_LjQHig"])',
    },
    {
        id: 'more-from-youtube-panel',
        label: 'More From YouTube Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-section-renderer:not(:has(a[href="/"])):has(a[href^="/premium"], a[href^="https://music.youtube.com"], a[href^="https://www.youtubekids.com"], a[href^="/labs"]), ytd-guide-collapsible-section-entry-renderer ytd-guide-entry-renderer:has(> a[href^="/premium"], > a[href^="https://music.youtube.com"], > a[href^="https://www.youtubekids.com"], > a[href^="/labs"])',
    },
    {
        id: 'more-menu',
        label: 'More Menu (Memberships, Music, Gaming, ...)',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-collapsible-section-entry-renderer:has(a[href="/channel_memberships"], a[href="/gaming"], a[href^="https://www.youtubekids.com"])',
    },
    {
        id: 'settings-panel',
        label: 'Settings Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-section-renderer:not(:has(a[href="/"])):has(a[href="/account"])',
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
        css: 'ytd-rich-item-renderer:has(ytd-ad-slot-renderer), ytd-ad-slot-renderer, ytd-search-pyv-renderer, ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"], [id="player-ads"], div[id="masthead-ad"]',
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
        css: 'ytd-thumbnail, ytd-playlist-thumbnail, .ytLockupViewModelContentImage, yt-thumbnail-view-model',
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
        css: 'div[id="metadata-line"], .ytContentMetadataViewModelMetadataRow:has(.ytContentMetadataViewModelLeadingIcon), .ytContentMetadataViewModelMetadataRow:nth-child(2):not(:has(a, badge-shape)), .shortsLockupViewModelHostOutsideMetadataSubhead',
    },
    {
        id: 'lowercase-title',
        label: 'Lowercase Titles',
        category: 'General',
        pageTypes: [],
        css: 'ytd-watch-metadata div[id="title"], [id="video-title"], .ytLockupMetadataViewModelTitle, .shortsLockupViewModelHostMetadataTitle',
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
        css: 'ytd-watch-metadata div[id="title"]',
    },
    {
        id: 'video-subscribers',
        label: 'Subscriber Count',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-watch-metadata [id="owner-sub-count"]',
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
        css: 'ytd-watch-metadata segmented-like-dislike-button-view-model',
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
        id: 'video-report',
        label: 'Report (Three Dots Menu)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        xpath: "/html/body/ytd-app/ytd-popup-container//ytd-menu-service-item-renderer[.//yt-formatted-string[normalize-space(.)='Report']]",
    },
    {
        id: 'video-description',
        label: 'Description Box',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div:has(> div[id="description-inner"]), ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-structured-description"], yt-side-rail-view-model toggle-button-view-model:has(button[aria-label="Description"])',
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
        css: 'ytd-comments, [id="comments-leave-behind"], ytd-watch-metadata [id="comment-teaser"], ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"], yt-side-rail-view-model toggle-button-view-model:has(button[aria-label="Comments"])',
    },
    {
        id: 'video-comments-avatars',
        label: 'Comment Avatars',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-comments [id="author-thumbnail"] > :is(a, button)',
    },
    {
        id: 'video-comments-replies',
        label: 'Comment Replies',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-comments div[id="replies"]',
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
        css: 'div[id="offer-module"], ytd-merch-shelf-renderer',
    },
    {
        id: 'video-tabs',
        label: 'Related Video Tabs',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '#related :is(yt-related-chip-cloud-renderer, yt-chip-cloud-renderer, chip-bar-view-model)',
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
        css: '#related yt-thumbnail-overlay-badge-view-model:has(.ytBadgeShapeThumbnailSpecial)',
    },
    {
        id: 'video-suggested-shorts',
        label: 'Shorts in Sidebar',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '#related :is(ytd-reel-shelf-renderer, grid-shelf-view-model:has(ytm-shorts-lockup-view-model))',
    },
    {
        id: 'ambient-glow',
        label: 'Ambient Glow Around the Player (Saves CPU)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '[id="cinematics-container"]',
    },
    {
        id: 'disable-autoplay',
        label: 'Turn Off Autoplay and Up Next',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '.ytp-autonav-toggle',
    },
    {
        id: 'video-end-screen',
        label: 'End Screen Suggestions',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '.ytp-endscreen-content, .ytp-fullscreen-grid',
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
        css: '.ytp-settings-menu .ytp-menuitem:has(path[d^="M12 1c1.44 0 2.87"])',
    },
    {
        id: 'video-settings-sleep-timer',
        label: 'Sleep Timer Option',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '.ytp-settings-menu .ytp-menuitem:has(path[d^="M12.33 1.00C12.22"])',
    },
    {
        id: 'video-progress-bar-dot',
        label: 'Progress Bar Dot',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '.ytp-scrubber-container',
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
    {
        id: 'show-dislikes',
        label: 'Show Dislike Count (Return YouTube Dislike)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
    },

    // Skip Segments
    {
        id: 'skip-sponsor',
        label: 'Skip Sponsors (SponsorBlock)',
        category: 'Skip Segments',
        pageTypes: [PAGE_TYPES.VIDEO],
    },
    {
        id: 'skip-selfpromo',
        label: 'Skip Self-Promotion (SponsorBlock)',
        category: 'Skip Segments',
        pageTypes: [PAGE_TYPES.VIDEO],
    },
    {
        id: 'skip-interaction',
        label: 'Skip Like and Subscribe Reminders (SponsorBlock)',
        category: 'Skip Segments',
        pageTypes: [PAGE_TYPES.VIDEO],
    },
    {
        id: 'skip-intro',
        label: 'Skip Intros (SponsorBlock)',
        category: 'Skip Segments',
        pageTypes: [PAGE_TYPES.VIDEO],
    },
    {
        id: 'skip-outro',
        label: 'Skip Outros and End Cards (SponsorBlock)',
        category: 'Skip Segments',
        pageTypes: [PAGE_TYPES.VIDEO],
    },

    // Other
    {
        id: 'subscriptions-shorts',
        label: 'Shorts in Subscriptions',
        category: 'Other',
        pageTypes: [PAGE_TYPES.SUBSCRIPTIONS],
        css: 'ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts], ytm-shorts-lockup-view-model), ytd-rich-shelf-renderer[is-shorts]',
    },
    {
        id: 'search-shorts',
        label: 'Shorts in Search',
        category: 'Other',
        pageTypes: [PAGE_TYPES.SEARCH],
        css: 'ytd-reel-shelf-renderer, grid-shelf-view-model:has(ytm-shorts-lockup-view-model), ytd-video-renderer:has(a[href^="/shorts/"])',
    },
    {
        id: 'search-people-also-searched',
        label: 'People Also Searched',
        category: 'Other',
        pageTypes: [PAGE_TYPES.SEARCH],
        css: 'div[id="contents"] > ytd-horizontal-card-list-renderer',
    },
    {
        id: 'pause-channel-trailer',
        label: 'Pause Channel Trailer',
        category: 'Other',
        pageTypes: [PAGE_TYPES.CHANNEL],
    },
];
