import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { AutoplayMode } from '@/utils/autoplay';
import type { YoutubeToggles } from '@/utils/youtube';

interface RiseProps {
    /** How far the content moves up once the part above it is cut. */
    readonly by: number;
    readonly when: boolean | undefined;
    readonly children: ReactNode;
}

/** Closes the gap a cut part leaves. */
function Rise({ by, when = false, children }: RiseProps) {
    return (
        <div className="scene-rise" data-raised={when} style={{ '--rise': `${-by}px` } as CSSProperties}>
            {children}
        </div>
    );
}

interface PartProps {
    /** Position on the page: x, y, width, height. */
    readonly box: readonly [number, number, number, number];
    readonly cut?: boolean | undefined;
    /** Parts cut by the same choice leave one after the other. */
    readonly delay?: number;
    readonly children: ReactNode;
}

/** A piece of the page that a setting can cut away. */
function Part({ box: [left, top, width, height], cut = false, delay = 0, children }: PartProps) {
    return (
        <div
            className="scene-part"
            data-cut={cut}
            style={{ left, top, width, height, '--delay': `${delay}ms` } as CSSProperties}
        >
            <svg width={width} height={height}>
                {children}
            </svg>
        </div>
    );
}

const PERSON = 'M0 29c0-8 4-11 10-11s10 3 10 11zM10 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12z';

const RELATED = [
    { title: ['Don’t watch', 'this at night'], color: '#3d63b8', label: '?!' },
    { title: ['10 signs you’re', 'doing it wrong'], color: '#b8862a', label: '10' },
    { title: ['He did NOT', 'expect this'], color: '#2d8076', label: 'NO' },
    { title: ['Every snack,', 'ranked'], color: '#b0446c', label: '#1' },
    { title: ['We need to talk'], color: '#6a57ad', label: '…' },
    { title: ['I tried it for', '30 days'], color: '#4c8548', label: '30' },
    { title: ['The truth about', 'open tabs'], color: '#3d63b8', label: '99+' },
    { title: ['Gone tomorrow'], color: '#b8862a', label: '24h' },
    { title: ['Reacting to', 'reactions'], color: '#b0446c', label: 'LOL' },
    { title: ['Part 2 is worse'], color: '#2d8076', label: '2/9' },
    { title: ['You missed this'], color: '#6a57ad', label: '!!' },
];

/** A thumbnail, 52 by 29. */
function Thumbnail({ color, label }: { readonly color: string; readonly label: string }) {
    return (
        <>
            <rect width="52" height="29" rx="4" fill={color} />
            <path d={PERSON} transform="translate(29)" className="art" />
            <text x="5" y="19" className="scene-label">
                {label}
            </text>
        </>
    );
}

const SHORTS = ['#b0446c', '#2d8076', '#b8862a'];

const COMMENTS = [
    { name: '@nightowl', text: 'who else is watching this at 3am' },
    { name: '@tunnelfan', text: '4:12:07 best tunnel' },
    { name: '@marta', text: 'first' },
    { name: '@conductor_dan', text: 'I was on this train' },
    { name: '@pim', text: 'wrong, best tunnel is at 5:40:12' },
];

/** The video on the page. Its loops run at the chosen playback speed. */
function Film({ speed }: { readonly speed: number }) {
    const film = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const loops = film.current?.getAnimations({ subtree: true }) ?? [];
        for (const loop of loops) loop.updatePlaybackRate(speed);
    }, [speed]);

    // Every layer is one 240px tile drawn twice, so moving it by one tile loops without a seam.
    const layer = (name: string, tile: ReactNode) => (
        <svg className={`film-layer ${name}`} width="480" height="135">
            {tile}
            <g transform="translate(240)">{tile}</g>
        </svg>
    );

    return (
        <div className="film" ref={film}>
            <svg className="film-layer" width="240" height="135">
                <circle cx="74" cy="62" r="25" fill="#ffd9b0" />
            </svg>
            {layer(
                'film-peaks',
                <path fill="#a63f2b" d="M0 92 26 66l16 13 30-37 24 29 14-11 34 36 22-20 18 15 26-32 30 33v55H0z" />,
            )}
            {layer('film-hills', <path fill="#5c2019" d="M0 104c34-20 58-18 92-4s56 14 84 0 44-12 64 4v31H0z" />)}
            {layer(
                'film-poles',
                <>
                    <path fill="none" stroke="#2a0f0c" strokeWidth="0.8" d="M0 58q60 0 120-14 60 14 120 14" />
                    <path fill="none" stroke="#2a0f0c" strokeWidth="2.4" d="M120 36v99M112 44h16" />
                    <path fill="#2a0f0c" d="M0 122h240v13H0z" />
                </>,
            )}
            <span className="film-progress" />
        </div>
    );
}

interface YoutubeSceneProps {
    readonly toggles: YoutubeToggles;
    readonly autoplay: AutoplayMode;
    readonly speed: number;
    /** Moves in on the player. */
    readonly closeUp: boolean;
}

/** A YouTube watch page that shows what the given settings leave of it. */
export function YoutubeScene({ toggles, autoplay, speed, closeUp }: YoutubeSceneProps) {
    const noShorts = toggles['hide-shorts-everywhere'] || toggles['video-suggested-shorts'];
    const autoplays = autoplay === 'native' && !toggles['disable-autoplay'];

    return (
        <div className="scene" data-close-up={closeUp} aria-hidden="true">
            <div className="scene-page">
                <Part box={[0, 0, 400, 32]}>
                    <rect x="14" y="11" width="15" height="10.5" rx="3" className="ink" />
                    <path d="M19.5 13.7v5.1l4.4-2.55z" fill="#0c0b0a" />
                    <text x="32" y="20" className="ink scene-logo">
                        YouTube
                    </text>
                    <rect x="126.5" y="8.5" width="150" height="16" rx="8" className="outline" />
                    <path d="M265 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zm-.7 1.8 2 2" className="outline" />
                    <circle cx="379" cy="16.5" r="7" fill="#7b4a38" />
                </Part>

                <Part box={[14, 171, 240, 44]}>
                    <text y="17" className="ink scene-title">
                        Seven hours by train
                    </text>
                    <circle cx="8.5" cy="33" r="8.5" fill="#a63f2b" />
                    <text x="23" y="32" className="ink scene-strong">
                        Slow Rail
                    </text>
                    <rect x="98" y="25" width="48" height="16" rx="8" className="ink" />
                    <text x="122" y="35.8" textAnchor="middle" fill="#0c0b0a" className="scene-strong">
                        Subscribe
                    </text>
                    <rect x="204" y="25" width="36" height="16" rx="8" className="box" />
                    <path d="M211 34h2.5v4H211zm3.5 0 2.4-4.5c1.4 0 1.5 1 1.2 2.5h2.6l-1 6h-5.2z" className="dim" />
                    <text x="224" y="35.8" className="dim">
                        9K
                    </text>
                </Part>
                <Part box={[37, 204, 58, 10]} cut={toggles['video-subscribers']} delay={60}>
                    <text y="7.5" className="dim">
                        212K subscribers
                    </text>
                </Part>

                <Part box={[14, 219, 240, 32]} cut={toggles['video-description']} delay={90}>
                    <rect width="240" height="32" rx="6" className="box" />
                    <text x="8" y="13" className="ink scene-strong">
                        1.2M views · 3 weeks ago
                    </text>
                    <text x="8" y="24.5" className="dim">
                        The whole line in one take, from the front cab.
                    </text>
                </Part>

                <Rise by={37} when={toggles['video-description']}>
                    <Part box={[14, 256, 240, 180]} cut={toggles['video-comments']} delay={120}>
                        <text y="9" className="ink scene-strong">
                            2,418 Comments
                        </text>
                        {COMMENTS.map(({ name, text }, index) => (
                            <g key={name} transform={`translate(0 ${index * 32 + 20})`}>
                                <circle cx="8" cy="10" r="8" fill={RELATED[index]!.color} />
                                <text x="23" y="8" className="dim">
                                    {name}
                                </text>
                                <text x="23" y="18" className="ink scene-comment">
                                    {text}
                                </text>
                            </g>
                        ))}
                    </Part>
                </Rise>

                <Part box={[266, 36, 120, 38]} cut={toggles.ads}>
                    <rect width="120" height="38" rx="6" className="box" />
                    <rect x="4" y="4" width="48" height="30" rx="4" fill="#e3b341" />
                    <text x="28" y="23.5" textAnchor="middle" className="scene-sale">
                        −70%
                    </text>
                    <text x="58" y="16" className="ink scene-strong">
                        Ends tonight
                    </text>
                    <text x="58" y="26" className="dim">
                        Sponsored
                    </text>
                </Part>

                <Rise by={46} when={toggles.ads}>
                    <Part box={[266, 82, 120, 84]} cut={noShorts}>
                        <path d="m8 2.5-5 3v5l5 3 5-3v-5z" className="ink" />
                        <path d="M6.8 6.2v3.6l3-1.8z" fill="#0c0b0a" />
                        <text x="17" y="11.5" className="ink scene-heading">
                            Shorts
                        </text>
                        {SHORTS.map((color, index) => (
                            <g key={color} transform={`translate(${index * 41} 19)`}>
                                <rect width="38" height="65" rx="5" fill={color} />
                                <path d={PERSON} transform="translate(5 23) scale(1.4 1.45)" className="art" />
                            </g>
                        ))}
                    </Part>

                    <Rise by={94} when={noShorts}>
                        <Part box={[266, 176, 120, 396]} cut={toggles['video-suggested-videos']} delay={70}>
                            {RELATED.map(({ title, color, label }, index) => (
                                <g key={title[0]} transform={`translate(0 ${index * 36})`}>
                                    <Thumbnail color={color} label={label} />
                                    {title.map((line, row) => (
                                        <text key={line} x="58" y={8.5 + row * 9} className="ink">
                                            {line}
                                        </text>
                                    ))}
                                </g>
                            ))}
                        </Part>
                    </Rise>
                </Rise>

                <div className="scene-player">
                    <Film speed={speed} />
                    <Part box={[117, 17, 110, 64]} cut={toggles['video-end-screen']} delay={40}>
                        {RELATED.slice(2, 6).map(({ color, label }, index) => (
                            <g key={color} transform={`translate(${(index % 2) * 56 + 1} ${index > 1 ? 34 : 1})`}>
                                <Thumbnail color={color} label={label} />
                                <rect width="52" height="29" rx="4" fill="none" stroke="#fff" />
                            </g>
                        ))}
                    </Part>
                    <span className="scene-segment" data-on={toggles['skip-sponsor'] === true} />
                    <svg className="scene-controls" width="240" height="16">
                        <path d="M9 4v7M12.5 4v7M20 4v7l5-3.5zM26.5 4v7" />
                        <path d="M221 6.5v-2h3m4 0h3v2m0 2.5v2h-3m-4 0h-3v-2" />
                    </svg>
                    <span className="scene-autoplay" data-on={autoplays} />
                </div>
            </div>
        </div>
    );
}
