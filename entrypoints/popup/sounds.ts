/** Quiet enough to sit under whatever is playing. */
const VOLUME = 0.05;
const LENGTH = 0.22;

const D4 = 293.66;
const G4 = 392;

let context: AudioContext | undefined;

/** A soft "blum": a low tone that slides up into its pitch and fades out. */
function blum(audio: AudioContext, pitch: number, start: number): void {
    const tone = audio.createOscillator();
    tone.frequency.setValueAtTime(pitch * 0.7, start);
    tone.frequency.exponentialRampToValueAtTime(pitch, start + 0.05);

    const volume = audio.createGain();
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(VOLUME, start + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + LENGTH);

    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + LENGTH);
}

// Only call these from a click or submit handler: browsers keep a page silent until the user acts.
function play(...pitches: number[]): void {
    try {
        context ??= new AudioContext();
        const audio = context;
        audio.resume().catch(() => undefined);
        pitches.forEach((pitch, index) => blum(audio, pitch, audio.currentTime + index * 0.09));
    } catch {
        // No sound output. The setup works without it.
    }
}

export function playStep(): void {
    play(D4);
}

/** The same sound, followed by the note it leads to. */
export function playDone(): void {
    play(D4, G4);
}
