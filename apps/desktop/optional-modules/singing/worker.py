"""Offline score-to-vocal renderer using a saved CosyVoice timbre and WORLD."""
import argparse
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'cosyvoice3'))
from worker import block_network, load_engine, use_profile


def sing_note(wave, rate, midi, seconds):
    import numpy as np
    import pyworld as world

    wave = np.ascontiguousarray(wave, dtype=np.float64)
    loud = np.flatnonzero(np.abs(wave) > max(0.002, np.max(np.abs(wave)) * .05))
    if not len(loud):
        raise ValueError('syllable has no audible signal')
    wave = np.pad(wave[max(0, loud[0] - rate // 100):loud[-1] + rate // 40], (0, rate // 40))
    pitch, time = world.dio(wave, rate, f0_floor=75, f0_ceil=650, frame_period=5.)
    pitch = world.stonemask(wave, pitch, time, rate)
    voiced = np.flatnonzero(pitch > 0)
    if len(voiced) < 5:
        pitch, time = world.harvest(wave, rate, f0_floor=75, f0_ceil=650, frame_period=5.)
        voiced = np.flatnonzero(pitch > 0)
    if len(voiced) < 5:
        raise ValueError('syllable has too little stable voicing')
    spectrum = world.cheaptrick(wave, pitch, time, rate)
    aperiodicity = world.d4c(wave, pitch, time, rate)

    # Keep the attack and release short. Sustain the vowel between those two landmarks.
    first = time[voiced[0]]
    last = time[voiced[-1]]
    attack = min(first, .10, seconds * .23)
    release = min(max(time[-1] - last, .018), .13, seconds * .25)
    count = max(2, round(seconds / .005))
    note_time = np.arange(count) * .005
    source_time = np.interp(note_time, [0, max(.0001, attack), seconds - release, seconds], [0, first, last, time[-1]])
    index = np.clip(source_time / .005, 0, len(time) - 1)
    lo = np.floor(index).astype(int)
    hi = np.minimum(lo + 1, len(time) - 1)
    weight = (index - lo)[:, None]
    target_pitch = 440 * 2 ** ((midi - 69) / 12)
    vibrato = .14 * np.sin(2 * np.pi * 5.2 * note_time) * np.clip((note_time - .16) / .19, 0, 1)
    f0 = np.where(pitch[np.rint(index).astype(int)] > 0, target_pitch * 2 ** (vibrato / 12), 0.)
    rendered = world.synthesize(f0, spectrum[lo] * (1 - weight) + spectrum[hi] * weight,
                                aperiodicity[lo] * (1 - weight) + aperiodicity[hi] * weight, rate, frame_period=5.)
    length = round(seconds * rate)
    rendered = np.pad(rendered[:length], (0, max(0, length - len(rendered))))
    fade = min(length // 4, round(.014 * rate))
    ramp = np.linspace(0, 1, fade)
    rendered[:fade] *= ramp
    rendered[-fade:] *= ramp[::-1]
    return rendered * min(4, .69 / max(np.max(np.abs(rendered)), .001))


def main():
    parser = argparse.ArgumentParser()
    for name in ('runtime', 'score', 'output', 'profile-root', 'profile'):
        parser.add_argument('--' + name, required=True)
    args = parser.parse_args()
    block_network()
    import numpy as np
    import soundfile as sf
    import torch

    score = json.loads(Path(args.score).read_text(encoding='utf-8'))
    lock = json.loads((Path(__file__).resolve().parent.parent / 'cosyvoice3/assets.lock.json').read_text(encoding='utf-8'))
    root = Path(args.profile_root)
    engine = load_engine(Path(args.runtime))
    use_profile(engine, args.profile, root, root, lock)
    rate = engine.sample_rate
    syllables = {}
    parts = [np.zeros(round(.12 * rate))]
    for item in score['notes']:
        lyric, seconds = item['lyric'], item['beats'] * 60 / score['bpm']
        if not lyric:
            parts.append(np.zeros(round(seconds * rate)))
            continue
        for suffix in ('。', '！', '……'):
            if lyric not in syllables:
                with torch.inference_mode():
                    chunks = [part['tts_speech'].detach().cpu().float().numpy().reshape(-1)
                              for part in engine.inference_zero_shot(lyric + suffix, '', '', zero_shot_spk_id=args.profile, stream=False)]
                if not chunks:
                    continue
                syllables[lyric] = np.concatenate(chunks)
            try:
                parts.append(sing_note(syllables[lyric], rate, item['midi'], seconds))
                break
            except ValueError:
                syllables.pop(lyric)
        else:
            raise ValueError(f'failed to render sung note {len(parts)}')
    song = np.concatenate([*parts, np.zeros(round(.18 * rate))])
    if not np.isfinite(song).all() or np.sqrt(np.mean(song * song)) < .003:
        raise ValueError('invalid singing output')
    sf.write(args.output, song, rate, format='WAV', subtype='PCM_16')


if __name__ == '__main__':
    main()
