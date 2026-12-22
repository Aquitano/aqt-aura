import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { ensureStyle } from './ensure-style';
import {
    DEFAULT_PLAYBACK_SPEED,
    formatPlaybackSpeed,
    getMainVideo,
    MAX_PLAYBACK_SPEED,
    MIN_PLAYBACK_SPEED,
    normalizePlaybackSpeed,
    PLAYBACK_SPEED_STEP,
    type PlaybackManager,
} from '@/utils/playback';

const ROOT_ID = 'aqt-speed-control';
const STYLE_ID = 'aqt-speed-control-style';
const MENU_CLOSE_DELAY_MS = 300;
// Below one mouse notch at any display scale; touchpads send many small events that add up to it.
const WHEEL_STEP_PX = 50;

const EASING = 'cubic-bezier(0.2, 0, 0.2, 1)';

const STYLES = `
#${ROOT_ID} {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    min-width: 40px;
    margin-right: 8px;
    vertical-align: top;
    z-index: 6000;
}
#${ROOT_ID} .aqt-speed-label {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    padding: 0;
    border: none;
    background: none;
    color: #fff;
    font-size: 109%;
    font-weight: bold;
    line-height: 1;
    cursor: pointer;
}
#${ROOT_ID} .aqt-speed-menu {
    position: absolute;
    bottom: 49px;
    left: 50%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 16px;
    white-space: nowrap;
    background-color: rgba(20, 20, 20, 0.9);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 24px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
    backdrop-filter: blur(10px);
    z-index: 7000;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transform: translateX(-50%) translateY(8px);
    transition: opacity 0.2s ${EASING}, transform 0.2s ${EASING}, visibility 0s linear 0.2s;
}
#${ROOT_ID}[data-open] .aqt-speed-menu {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateX(-50%) translateY(0);
    transition: opacity 0.2s ${EASING}, transform 0.2s ${EASING}, visibility 0s;
}
#${ROOT_ID} .aqt-speed-reset {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: none;
    background: none;
    color: #aaa;
    font-size: 16px;
    cursor: pointer;
    transition: color 0.2s;
}
#${ROOT_ID} .aqt-speed-reset:hover {
    color: #fff;
}
#${ROOT_ID} .aqt-speed-slider {
    -webkit-appearance: none;
    appearance: none;
    width: 120px;
    height: 4px;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
    outline: none;
    cursor: pointer;
}
#${ROOT_ID} .aqt-speed-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 14px;
    height: 14px;
    background: #fff;
    border-radius: 50%;
    cursor: pointer;
    box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.1);
    transition: transform 0.1s;
}
#${ROOT_ID} .aqt-speed-slider::-webkit-slider-thumb:hover {
    transform: scale(1.2);
}
`;

/** Speed readout in the player controls: hover for a slider, scroll to step, click to reset. */
export class SpeedControl {
    private root: HTMLElement | null = null;
    private label: HTMLButtonElement | null = null;
    private slider: HTMLInputElement | null = null;
    private closeTimer: number | undefined;
    private wheelDistance = 0;

    constructor(
        ctx: ContentScriptContext,
        private readonly playback: PlaybackManager,
    ) {
        ctx.addEventListener(
            document,
            'ratechange',
            (event) => {
                if (event.target === getMainVideo()) this.render();
            },
            { capture: true },
        );
        // YouTube's own shortcuts step from a speed that ignores ours, so 1.5x would "increase" to 1.25x.
        ctx.addEventListener(
            window,
            'keydown',
            (event) => {
                if ((event.key !== '>' && event.key !== '<') || isTyping(event) || !getMainVideo()) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                this.step(event.key === '>' ? 1 : -1);
            },
            { capture: true },
        );
        ctx.onInvalidated(() => {
            clearTimeout(this.closeTimer);
            this.root?.remove();
            document.getElementById(STYLE_ID)?.remove();
        });
    }

    /** Cheap to call repeatedly; YouTube re-creates the player controls on some navigations. */
    ensureMounted(): void {
        if (this.root?.isConnected) return;

        const controls = document.querySelector('#movie_player .ytp-right-controls');
        if (!controls) return;

        ensureStyle(STYLE_ID, STYLES);

        this.root ??= this.build();
        controls.prepend(this.root);
        this.render();
    }

    private build(): HTMLElement {
        const root = document.createElement('div');
        root.id = ROOT_ID;

        const label = document.createElement('button');
        label.type = 'button';
        label.className = 'ytp-button aqt-speed-label';
        label.title = 'Click to reset, scroll to change';
        label.addEventListener('click', (event) => {
            event.stopPropagation();
            this.playback.setSpeed(DEFAULT_PLAYBACK_SPEED);
        });

        const reset = document.createElement('button');
        reset.type = 'button';
        reset.className = 'aqt-speed-reset';
        reset.textContent = '↺';
        reset.title = `Reset to ${formatPlaybackSpeed(DEFAULT_PLAYBACK_SPEED)}`;
        reset.addEventListener('click', (event) => {
            event.stopPropagation();
            this.playback.setSpeed(DEFAULT_PLAYBACK_SPEED);
        });

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'aqt-speed-slider';
        slider.min = String(MIN_PLAYBACK_SPEED);
        slider.max = String(MAX_PLAYBACK_SPEED);
        slider.step = String(PLAYBACK_SPEED_STEP);
        slider.addEventListener('input', (event) => {
            event.stopPropagation();
            const value = Number.parseFloat(slider.value);
            if (Number.isFinite(value)) {
                this.playback.setSpeed(value);
            }
            // Dragging can leave the control's bounds; keep the menu open while the value changes.
            this.openMenu();
        });

        // A focused slider would swallow Space, which should keep pausing the video.
        slider.addEventListener('pointerup', () => slider.blur());

        const menu = document.createElement('div');
        menu.className = 'aqt-speed-menu';
        menu.append(reset, slider);
        root.append(label, menu);

        root.addEventListener('mouseenter', () => this.openMenu());
        root.addEventListener('mouseleave', () => this.scheduleCloseMenu());
        root.addEventListener(
            'wheel',
            (event) => {
                event.preventDefault();
                event.stopPropagation();
                this.wheelDistance += event.deltaY;
                if (Math.abs(this.wheelDistance) < WHEEL_STEP_PX) return;
                this.step(this.wheelDistance > 0 ? -1 : 1);
                this.wheelDistance = 0;
            },
            { passive: false },
        );

        this.label = label;
        this.slider = slider;
        return root;
    }

    private step(direction: 1 | -1): void {
        const current = getMainVideo()?.playbackRate ?? this.playback.getSpeed();
        this.playback.setSpeed(normalizePlaybackSpeed(current + direction * PLAYBACK_SPEED_STEP));
    }

    private render(): void {
        const speed = getMainVideo()?.playbackRate ?? this.playback.getSpeed();
        if (this.label) {
            this.label.textContent = formatPlaybackSpeed(speed);
        }
        if (this.slider && document.activeElement !== this.slider) {
            this.slider.value = String(speed);
        }
    }

    private openMenu(): void {
        clearTimeout(this.closeTimer);
        this.root?.setAttribute('data-open', '');
    }

    private scheduleCloseMenu(): void {
        clearTimeout(this.closeTimer);
        // Not ctx.setTimeout: it registers a listener per call that lives as long as the page.
        this.closeTimer = window.setTimeout(() => this.root?.removeAttribute('data-open'), MENU_CLOSE_DELAY_MS);
    }
}

function isTyping(event: KeyboardEvent): boolean {
    const target = event.composedPath()[0];
    return target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea'));
}
