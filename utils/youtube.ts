export const PAGE_TYPES = {
    HOME: 'home',
    SUBSCRIPTIONS: 'subscriptions',
    VIDEO: 'video',
    SEARCH: 'search',
    DOWNLOADS: 'downloads',
    CHANNEL: 'channel',
} as const;

export type PageType = (typeof PAGE_TYPES)[keyof typeof PAGE_TYPES];

export type YoutubeToggleId = (typeof ELEMENTS)[number]['id'];

/** Enabled YouTube tweaks by element id; absent means off. */
export type YoutubeToggles = Partial<Record<YoutubeToggleId, boolean>>;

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

/** A user-toggleable tweak. Some also have, or only are, a behavior in entrypoints/youtube.content/. */
export interface YoutubeElement<Id extends string = string> {
    readonly id: Id;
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

// Older sidebars have separate panels. In the shared More menu, hide only this panel's links.
function guidePanel(...paths: string[]): string {
    const links = paths.map((path) => `a[href^="${path}"]`).join(', ');
    return [
        `ytd-guide-section-renderer:not(:has(a[href="/"], ytd-guide-collapsible-section-entry-renderer)):has(${links})`,
        `ytd-guide-collapsible-section-entry-renderer ytd-guide-entry-renderer:has(> :is(${links}))`,
    ].join(', ');
}

const ELEMENTS = [
    // Header
    {
        id: 'logo',
        label: 'Hide YouTube Logo',
        category: 'Header',
        pageTypes: [],
        css: 'ytd-topbar-logo-renderer',
    },
    {
        id: 'microphone-search',
        label: 'Hide Microphone Icon',
        category: 'Header',
        pageTypes: [],
        css: '[id="voice-search-button"]',
    },
    {
        id: 'create',
        label: 'Hide Create (Plus) Icon',
        category: 'Header',
        pageTypes: [],
        css: 'div[id="buttons"][class*="ytd-masthead"] > ytd-button-renderer:not(:has(a[href^="https://accounts.google.com"]))',
    },
    {
        id: 'notification-button',
        label: 'Hide Notifications Icon',
        category: 'Header',
        pageTypes: [],
        css: 'ytd-notification-topbar-button-renderer',
    },
    {
        id: 'profile-sign-out',
        label: 'Hide Sign Out Button (Profile)',
        category: 'Header',
        pageTypes: [],
        css: 'ytd-compact-link-renderer > a[href="/logout"]',
    },

    // Home
    {
        id: 'scheduled-videos',
        label: 'Hide Scheduled Videos',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(ytd-thumbnail-overlay-time-status-renderer[overlay-style="UPCOMING"])',
    },
    {
        id: 'live-videos',
        label: 'Hide Live Videos (Livestreams)',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(.ytBadgeShapeThumbnailLive)',
    },
    {
        id: 'tabs',
        label: 'Hide Tabs / Topic Chips',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-grid-renderer > #header:has(ytd-feed-filter-chip-bar-renderer, chip-bar-view-model)',
        extraRules: [{ css: '#frosted-glass', property: 'height', value: '56px' }],
    },
    {
        id: 'home-posts',
        label: 'Hide Community Posts',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(ytd-post-renderer)',
    },
    {
        id: 'home-shorts',
        label: 'Hide Shorts Section',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(ytm-shorts-lockup-view-model)',
    },
    {
        id: 'home-news',
        label: 'Hide Breaking News',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(a[href="/feed/news_destination"])',
    },
    {
        id: 'home-playables',
        label: 'Hide Playables',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(a[href*="/playables"], ytd-mini-game-card-view-model)',
    },
    {
        id: 'home-primetime-movies',
        label: 'Hide Primetime Movies',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-section-renderer:has(a[href^="/feed/storefront"])',
    },
    {
        id: 'playlist-mix',
        label: 'Hide Mix Playlists',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(a[href*="start_radio=1"])',
    },
    {
        id: 'podcast-playlist',
        label: 'Hide Podcasts',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        xpath: "//ytd-rich-item-renderer[.//yt-lockup-view-model//a[normalize-space(.)='View full podcast']]",
    },
    {
        id: 'viewed-videos',
        label: 'Hide Watched Videos',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has(:is([class*="WatchedProgressBarSegment"], #progress):is([style*="width: 100%"], [style*="width:100%"]))',
    },
    {
        id: 'partially-viewed-videos',
        label: 'Hide Started and Watched Videos',
        category: 'Home',
        pageTypes: [PAGE_TYPES.HOME],
        css: 'ytd-rich-item-renderer:has([class*="WatchedProgressBarSegment"], ytd-thumbnail:not([is-live-video]) #progress)',
    },
    {
        id: 'members-only',
        label: 'Hide Members Only Content',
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
        label: 'Hide Sidebar (Drawer)',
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
        label: 'Hide Home Button',
        category: 'Sidebar',
        pageTypes: [],
        css: ':is(ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer):has(> a[href="/"])',
    },
    {
        id: 'shorts-sidebar',
        label: 'Hide Shorts Button',
        category: 'Sidebar',
        pageTypes: [],
        css: ':is(ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer):has(> a[title="Shorts"], > a[title="YouTube Shorts"], > a[href^="/shorts"])',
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
        label: 'Hide Subscriptions Button',
        category: 'Sidebar',
        pageTypes: [],
        css: ':is(ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer):has(> a[href="/feed/subscriptions"]), ytd-guide-collapsible-section-entry-renderer:has([id="header-entry"] > a[href="/feed/subscriptions"])',
    },
    {
        id: 'you-btn',
        label: 'Hide You / Library Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:not([id="header-entry"]):has(> a[href="/feed/you"]), ytd-mini-guide-entry-renderer:has(> a[href="/feed/you"])',
    },
    {
        id: 'playlists-btn',
        label: 'Hide Playlists Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/playlists"])',
    },
    {
        id: 'your-videos-btn',
        label: 'Hide Your Videos Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href^="https://studio.youtube.com/channel"])',
    },
    {
        id: 'your-movies-and-tv',
        label: 'Hide Your Movies & TV',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/storefront?bp=ogUCKAQ%3D"])',
    },
    {
        id: 'your-podcasts',
        label: 'Hide Your Podcasts',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/podcasts"])',
    },
    {
        id: 'watch-later-btn',
        label: 'Hide Watch Later Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/playlist?list=WL"])',
    },
    {
        id: 'courses',
        label: 'Hide Your Courses',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/courses"])',
    },
    {
        id: 'liked-videos-btn',
        label: 'Hide Liked Videos Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/playlist?list=LL"])',
    },
    {
        id: 'clips-btn',
        label: 'Hide My Clips Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer:has(> a[href="/feed/clips"])',
    },
    {
        id: 'downloads-btn',
        label: 'Hide Downloads Button',
        category: 'Sidebar',
        pageTypes: [],
        css: 'div[id="section-items"] > ytd-guide-downloads-entry-renderer, ytd-mini-guide-entry-renderer:has(> a[href="/feed/downloads"])',
    },
    {
        id: 'subscriptions-panel',
        label: 'Hide Subscriptions List Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-section-renderer:not(:has(a[href="/"])):has(a[href="/feed/subscriptions"]) :is(ytd-guide-entry-renderer:not(:has(a[href="/feed/subscriptions"])), ytd-guide-collapsible-entry-renderer), ytd-guide-collapsible-section-entry-renderer:has([id="header-entry"] > a[href="/feed/subscriptions"]) :is([id="section-items-wrapper"], [id="expander-collapser-button"])',
    },
    {
        id: 'subscriptions-panel-new-indicator',
        label: 'Hide Subs New Indicator',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-entry-renderer[line-end-style="dot"] div[id="newness-dot"]',
    },
    {
        id: 'explore-panel',
        label: 'Hide Explore Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: /* @__PURE__ */ guidePanel(
            '/gaming',
            '/podcasts',
            '/playables',
            '/feed/charts',
            '/feed/storefront?bp=ogUCKAU',
            '/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ',
            '/channel/UC4R8DWoMoI7CAwX8_LjQHig',
        ),
    },
    {
        id: 'more-from-youtube-panel',
        label: 'Hide More From YouTube Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: /* @__PURE__ */ guidePanel(
            '/premium',
            'https://music.youtube.com',
            'https://www.youtubekids.com',
            '/labs',
            '/channel_memberships',
        ),
    },
    {
        id: 'more-menu',
        label: 'Hide More Menu (Charts, Memberships, Music, Gaming)',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-collapsible-section-entry-renderer:has([id="header-entry"] > a[title="More"], a[href^="/feed/charts"], a[href^="/channel_memberships"], a[href^="/gaming"], a[href^="https://www.youtubekids.com"])',
    },
    {
        id: 'settings-panel',
        label: 'Hide Settings Panel',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-section-renderer:not(:has(a[href="/"])):has(a[href="/account"])',
    },
    {
        id: 'footer',
        label: 'Hide Footer (Copyright)',
        category: 'Sidebar',
        pageTypes: [],
        css: 'ytd-guide-renderer > div[id="footer"]',
    },

    // General
    {
        id: 'ads',
        label: 'Hide Ads',
        category: 'General',
        pageTypes: [],
        css: 'ytd-rich-item-renderer:has(ytd-ad-slot-renderer), ytd-ad-slot-renderer, ytd-search-pyv-renderer, ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"], [id="player-ads"], div[id="masthead-ad"]',
    },
    {
        id: 'video-previews',
        label: 'Hide Video Previews (Hover)',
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
        label: 'Hide Meta Data (Views, Date)',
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
        label: 'Hide Download Badge',
        category: 'General',
        pageTypes: [PAGE_TYPES.DOWNLOADS],
        xpath: "//p[text()[contains(., 'Downloaded')]]",
    },

    // Video Player
    {
        id: 'video-title',
        label: 'Hide Video Title',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-watch-metadata div[id="title"]',
    },
    {
        id: 'video-subscribers',
        label: 'Hide Subscriber Count',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-watch-metadata [id="owner-sub-count"]',
    },
    {
        id: 'video-subscribe-button',
        label: 'Hide Subscribe Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-shape[id="subscribe-button-shape"]',
    },
    {
        id: 'video-subscribed-button',
        label: 'Hide Subscribed Notification Bell',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="notification-preference-button"]',
    },
    {
        id: 'video-join-button',
        label: 'Hide Join Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="sponsor-button"]',
    },
    {
        id: 'video-likes-dislikes',
        label: 'Hide Likes / Dislikes',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-watch-metadata segmented-like-dislike-button-view-model',
    },
    {
        id: 'video-share',
        label: 'Hide Share Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-view-model:has(button[aria-label="Share"])',
    },
    {
        id: 'video-download',
        label: 'Hide Download Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-download-button-renderer',
    },
    {
        id: 'video-thanks',
        label: 'Hide Thanks Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-view-model:has(button[aria-label="Thanks"])',
    },
    {
        id: 'video-save',
        label: 'Hide Save Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-view-model:has(button[aria-label="Save to playlist"])',
    },
    {
        id: 'video-clip',
        label: 'Hide Clip Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-view-model:has(button[aria-label="Clip"])',
    },
    {
        id: 'video-collapsed-buttons',
        label: 'Hide More Options (Three Dots)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-button-shape:has(button[aria-label="More actions"])',
    },
    {
        id: 'video-report',
        label: 'Hide Report (Three Dots Menu)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        xpath: "/html/body/ytd-app/ytd-popup-container//ytd-menu-service-item-renderer[.//yt-formatted-string[normalize-space(.)='Report']]",
    },
    {
        id: 'video-description',
        label: 'Hide Description Box',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div:has(> div[id="description-inner"]), ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-structured-description"], yt-side-rail-view-model toggle-button-view-model:has(button[aria-label="Description"])',
    },
    {
        id: 'video-views',
        label: 'Hide View Count',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="view-count"], yt-formatted-string[id="info"] > span:nth-of-type(-n+2)',
    },
    {
        id: 'video-people-mentioned-description',
        label: 'Hide People Mentioned (Desc)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'yt-video-attributes-section-view-model',
    },
    {
        id: 'video-chapters-description',
        label: 'Hide Chapters (Desc)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-horizontal-card-list-renderer[class*="ytd-structured-description-content-renderer"]',
    },
    {
        id: 'video-transcription-description',
        label: 'Hide Transcript (Desc)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-video-description-transcript-section-renderer',
    },
    {
        id: 'video-channel-links-description',
        label: 'Hide Channel Links (Desc)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-video-description-infocards-section-renderer',
    },
    {
        id: 'video-live-chat-replay',
        label: 'Hide Live Chat Replay',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="teaser-carousel"]',
    },
    {
        id: 'video-summary-ai-generated',
        label: 'Hide AI Summary',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="expandable-metadata"]',
    },
    {
        id: 'video-comments',
        label: 'Hide Comments',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-comments, [id="comments-leave-behind"], ytd-watch-metadata [id="comment-teaser"], ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"], yt-side-rail-view-model toggle-button-view-model:has(button[aria-label="Comments"])',
    },
    {
        id: 'video-comments-avatars',
        label: 'Hide Comment Avatars',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-comments [id="author-thumbnail"] > :is(a, button)',
    },
    {
        id: 'video-comments-replies',
        label: 'Hide Comment Replies',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-comments div[id="replies"]',
    },
    {
        id: 'video-categories-games',
        label: 'Hide Game/Category Cards',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '*:has(> * > ytd-rich-metadata-row-renderer)',
    },
    {
        id: 'video-offer-module',
        label: 'Hide Offer Module (Merch)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="offer-module"], ytd-merch-shelf-renderer',
    },
    {
        id: 'video-tabs',
        label: 'Hide Related Video Tabs',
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
        label: 'Hide Recommendations (Related Videos Sidebar)',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-item-section-renderer[class*="watch-next"]:has(> div[id="contents"])',
    },
    {
        id: 'video-suggested-videos-new-badge',
        label: "Hide 'New' Badge in Related Videos",
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '#related yt-thumbnail-overlay-badge-view-model:has(.ytBadgeShapeThumbnailSpecial)',
    },
    {
        id: 'video-suggested-shorts',
        label: 'Hide Shorts in Related Videos',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '#related :is(ytd-reel-shelf-renderer, grid-shelf-view-model:has(ytm-shorts-lockup-view-model))',
    },
    {
        id: 'ambient-glow',
        label: 'Hide Ambient Glow Around the Player (Saves CPU)',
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
        label: 'Hide End Screen Suggestions',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '.ytp-endscreen-content, .ytp-fullscreen-grid',
    },
    {
        id: 'video-shorts-description',
        label: 'Hide Shorts in Description',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'ytd-structured-description-content-renderer ytd-reel-shelf-renderer',
    },
    {
        id: 'stream-show-chat',
        label: 'Hide the Show Chat Button',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: 'div[id="show-hide-button"]',
    },
    {
        id: 'video-settings-playback-speed',
        label: 'Hide Playback Speed Option',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '.ytp-settings-menu .ytp-menuitem:has(path[d^="M12 1c1.44 0 2.87"])',
    },
    {
        id: 'video-settings-sleep-timer',
        label: 'Hide Sleep Timer Option',
        category: 'Video Player',
        pageTypes: [PAGE_TYPES.VIDEO],
        css: '.ytp-settings-menu .ytp-menuitem:has(path[d^="M12.33 1.00C12.22"])',
    },
    {
        id: 'video-progress-bar-dot',
        label: 'Hide Progress Bar Dot',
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
        label: 'Hide Shorts in Subscriptions',
        category: 'Shorts',
        pageTypes: [PAGE_TYPES.SUBSCRIPTIONS],
        css: 'ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts], ytm-shorts-lockup-view-model), ytd-rich-shelf-renderer[is-shorts]',
    },
    {
        id: 'search-shorts',
        label: 'Hide Shorts in Search',
        category: 'Shorts',
        pageTypes: [PAGE_TYPES.SEARCH],
        css: 'ytd-reel-shelf-renderer, grid-shelf-view-model:has(ytm-shorts-lockup-view-model), ytd-video-renderer:has(a[href^="/shorts/"])',
    },
    {
        id: 'search-people-also-searched',
        label: 'Hide People Also Searched',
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
] as const satisfies readonly YoutubeElement[];

export const YOUTUBE_ELEMENTS: readonly YoutubeElement<YoutubeToggleId>[] = ELEMENTS;
