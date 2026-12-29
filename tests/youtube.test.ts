import { describe, expect, it } from 'vitest';
import { shortsToWatchUrl } from '@/entrypoints/youtube.content/behaviors';
import { buildStylesheet } from '@/entrypoints/youtube.content/element-hider';
import { getPageType, PAGE_TYPES, YOUTUBE_ELEMENTS, type YoutubeElement } from '@/utils/youtube';
import { isMusicGenre } from '@/utils/playback';

const page = (path: string) => getPageType(new URL(path, 'https://www.youtube.com'));

function hasArguments(css: string): string[] {
    const args: string[] = [];
    for (let start = css.indexOf(':has('); start !== -1; start = css.indexOf(':has(', start + 1)) {
        let depth = 0;
        let end = start + ':has'.length;
        for (; end < css.length; end++) {
            if (css[end] === '(') depth++;
            if (css[end] === ')' && --depth === 0) break;
        }
        args.push(css.slice(start + ':has('.length, end));
    }
    return args;
}

describe('getPageType', () => {
    it('detects pages from the path', () => {
        expect(page('/')).toBe(PAGE_TYPES.HOME);
        expect(page('/?bp=1')).toBe(PAGE_TYPES.HOME);
        expect(page('/watch?v=abc')).toBe(PAGE_TYPES.VIDEO);
        expect(page('/results?search_query=lofi')).toBe(PAGE_TYPES.SEARCH);
        expect(page('/feed/subscriptions')).toBe(PAGE_TYPES.SUBSCRIPTIONS);
        expect(page('/feed/downloads')).toBe(PAGE_TYPES.DOWNLOADS);
    });

    it('recognizes every channel URL form', () => {
        for (const path of ['/@YouTube', '/@YouTube/videos', '/channel/UCBR8', '/c/YouTube', '/user/YouTube']) {
            expect(page(path)).toBe(PAGE_TYPES.CHANNEL);
        }
    });

    it('does not confuse query strings with paths', () => {
        expect(page('/playlist?list=watch')).toBeNull();
        expect(page('/shorts/abc')).toBeNull();
    });
});

describe('shortsToWatchUrl', () => {
    it('maps Shorts URLs to the watch page', () => {
        expect(shortsToWatchUrl(new URL('https://www.youtube.com/shorts/aB3_x-9?feature=share'))).toBe(
            '/watch?v=aB3_x-9',
        );
    });

    it('ignores other pages', () => {
        expect(shortsToWatchUrl(new URL('https://www.youtube.com/watch?v=abc'))).toBeNull();
    });
});

describe('isMusicGenre', () => {
    it("recognizes YouTube's music category", () => {
        expect(isMusicGenre(' Music ')).toBe(true);
    });

    it('does not classify other categories as music', () => {
        expect(isMusicGenre('Podcast')).toBe(false);
        expect(isMusicGenre(null)).toBe(false);
    });
});

describe('buildStylesheet', () => {
    const element = (overrides: Partial<YoutubeElement>): YoutubeElement => ({
        id: 'test',
        label: 'Test',
        category: 'Other',
        pageTypes: [],
        ...overrides,
    });

    it('hides global rules on every page', () => {
        expect(buildStylesheet([element({ css: 'a, b' })])).toBe(':is(a, b) { display: none !important; }');
    });

    it('scopes page-specific rules and custom declarations', () => {
        const css = buildStylesheet([
            element({
                css: '#title',
                pageTypes: [PAGE_TYPES.HOME, PAGE_TYPES.VIDEO],
                property: 'text-transform',
                value: 'lowercase',
            }),
        ]);
        expect(css).toBe(
            ':root:is([data-aqt-page="home"], [data-aqt-page="video"]) :is(#title) { text-transform: lowercase !important; }',
        );
    });

    it('includes extra rules and skips XPath-only entries', () => {
        const css = buildStylesheet([
            element({ xpath: '//p' }),
            element({ css: 'nav', extraRules: [{ css: 'main', property: 'margin-left', value: '0' }] }),
        ]);
        expect(css.split('\n')).toEqual([
            ':is(nav) { display: none !important; }',
            ':is(main) { margin-left: 0 !important; }',
        ]);
    });
});

describe('YOUTUBE_ELEMENTS', () => {
    it('has unique ids', () => {
        const ids = YOUTUBE_ELEMENTS.map((element) => element.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('never nests :has() inside :has(), which browsers reject', () => {
        for (const { id, css } of YOUTUBE_ELEMENTS) {
            for (const argument of hasArguments(css ?? '')) {
                expect(argument, id).not.toContain(':has(');
            }
        }
    });
});
