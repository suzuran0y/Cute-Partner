"""Offline role VC. Audio stays local; JSON lines report real chunk progress."""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'cosyvoice3'))
from worker import block_network, load_engine, use_profile


def progress(done, total):
    print(json.dumps({'done': done, 'total': total}), flush=True)


def humming(engine, profile, converted):
    """Track the converted melody, render a sustained role-generated nasal vowel."""
    import numpy as np
    import pyworld as world
    import torch
    with torch.inference_mode():
        chunks = [part['tts_speech'].detach().cpu().float().numpy().ravel()
                  for part in engine.inference_zero_shot('嗯。', '', '', zero_shot_spk_id=profile, stream=False)]
    nasal = np.ascontiguousarray(np.concatenate(chunks), dtype=np.float64)
    pitch, time = world.harvest(nasal, engine.sample_rate, f0_floor=65, f0_ceil=800)
    voiced = pitch > 0
    if voiced.sum() < 5:
        raise ValueError('角色哼唱素材没有足够的稳定发声，请重试')
    spectrum = world.cheaptrick(nasal, pitch, time, engine.sample_rate)[voiced].mean(axis=0)
    source = np.ascontiguousarray(converted, dtype=np.float64)
    melody, times = world.harvest(source, engine.sample_rate, f0_floor=65, f0_ceil=800)
    envelope = world.cheaptrick(source, melody, times, engine.sample_rate)
    loudness = np.sqrt(np.maximum(envelope.mean(axis=1), 1e-12))
    loudness = np.clip(loudness / max(float(np.percentile(loudness, 85)), 1e-6), 0, 1)
    spectra = np.tile(spectrum, (len(melody), 1)) * loudness[:, None] ** 2
    rendered = world.synthesize(melody, spectra, np.full_like(spectra, .03), engine.sample_rate)
    return rendered[:len(converted)]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--config', required=True)
    args = parser.parse_args()
    config = json.loads(Path(args.config).read_text(encoding='utf-8'))
    block_network()
    import numpy as np
    import soundfile as sf
    import torch
    import librosa

    parameters = config['params']
    backing_gain = parameters.get('backingGain', 1)
    if not (-6 <= parameters['pitch'] <= 6 and 0 <= parameters['guidance'] <= 1.5
            and .1 <= parameters['gain'] <= 2.5 and 0 <= backing_gain <= 1
            and parameters['kind'] in ('sing', 'hum')):
        raise ValueError('invalid conversion parameters')
    torch.manual_seed(parameters['seed'])
    np.random.seed(parameters['seed'])
    source, rate = sf.read(config['source'], dtype='float32', always_2d=True)
    source = source.mean(axis=1)
    offset, length = 0, len(source)
    if config.get('preview'):
        offset = round(config['preview']['start'] * rate)
        length = round(config['preview']['seconds'] * rate)
        source = source[offset:offset + length]
    if not 0 < len(source) / rate <= 600:
        raise ValueError('audio duration outside supported range')
    vocal_start = config.get('vocalStart')
    isolated = config.get('isolated', bool(config.get('backing')))
    lead_frames = max(0, round(vocal_start * rate) - offset) if isolated and vocal_start is not None else 0
    if lead_frames:
        source[:lead_frames] = 0
    vocal_guide = source.copy() if isolated else None
    if parameters['pitch']:
        source = librosa.effects.pitch_shift(source, sr=rate, n_steps=parameters['pitch'])
    engine = load_engine(Path(config['runtime']))
    lock = json.loads((Path(__file__).resolve().parents[2] / 'cosyvoice3/assets.lock.json').read_text(encoding='utf-8'))
    profiles = Path(config['profileRoot'])
    use_profile(engine, config['profile'], profiles, profiles, lock)
    engine.model.flow.decoder.inference_cfg_rate = parameters['guidance']
    features = engine.frontend.spk2info[config['profile']]
    output_rate = engine.sample_rate
    # Under the upstream 30-second tokenizer limit, with a small overlap at seams.
    chunk_size, overlap = round(18 * rate), round(.25 * rate)
    starts = list(range(0, max(1, len(source) - overlap), chunk_size - overlap))
    result = np.zeros(0, dtype=np.float32)
    scratch = Path(config['output']).with_suffix('.source.wav')
    progress(0, len(starts))
    for index, start in enumerate(starts):
        segment = source[start:start + chunk_size]
        output_length = round(len(segment) * output_rate / rate)
        if isolated and np.sqrt(np.mean(segment ** 2)) < .001:
            converted = np.zeros(output_length, dtype=np.float32)
        else:
            sf.write(scratch, segment, rate, subtype='PCM_16')
            tokens, token_len = engine.frontend._extract_speech_token(str(scratch))
            inputs = {key: features[key] for key in ('flow_prompt_speech_token', 'flow_prompt_speech_token_len',
                      'prompt_speech_feat', 'prompt_speech_feat_len', 'flow_embedding')}
            inputs.update(source_speech_token=tokens, source_speech_token_len=token_len)
            with torch.inference_mode():
                chunks = [chunk['tts_speech'].detach().cpu().float().numpy().ravel()
                          for chunk in engine.model.tts(**inputs, stream=False, speed=1.0)]
            if not chunks:
                raise ValueError('conversion returned no audio')
            converted = np.concatenate(chunks)
            converted = np.pad(converted[:output_length], (0, max(0, output_length - len(converted))))
        if len(result):
            fade = min(round(.25 * output_rate), len(result), len(converted))
            ramp = np.linspace(0, 1, fade)
            result[-fade:] = result[-fade:] * (1-ramp) + converted[:fade] * ramp
            result = np.concatenate([result, converted[fade:]])
        else:
            result = converted
        progress(index+1, len(starts))
    if parameters['kind'] == 'hum' and np.any(result):
        result = humming(engine, config['profile'], result)
    if not np.isfinite(result).all() or (not config.get('backing') and np.sqrt(np.mean(result ** 2)) < .001):
        raise ValueError('conversion output invalid or silent')
    result *= parameters['gain'] * min(1, .95 / max(float(np.abs(result).max()), .001))
    if config.get('backing'):
        if parameters['pitch']:
            # Change the analysis register without shifting the final key against the untouched backing.
            result = librosa.effects.pitch_shift(result, sr=output_rate, n_steps=-parameters['pitch'])
        with sf.SoundFile(config['backing']) as backing_file:
            if backing_file.samplerate != output_rate:
                raise ValueError('backing sample rate does not match the conversion')
            backing_file.seek(offset)
            backing = backing_file.read(len(result), dtype='float32', always_2d=True)
        if lead_frames and config.get('original'):
            length = min(len(backing), lead_frames + round(.04 * rate))
            with sf.SoundFile(config['original']) as original_file:
                original_file.seek(offset)
                original = original_file.read(length, dtype='float32', always_2d=True)
            end = min(length, len(original))
            blend = np.clip((np.arange(end) - lead_frames) / (.04 * rate), 0, 1)[:, None]
            backing[:end] = original[:end] * (1 - blend) + backing[:end] * blend
        result = result[:len(backing)] * vocal_gate(vocal_guide[:len(backing)], backing, rate, lead_frames)
        bed, voice = mix_tracks(backing, result, backing_gain)
        result = bed + voice[:, None]
        performance = {'vocal': frame_envelope(voice, output_rate), 'backing': frame_envelope(bed, output_rate),
                       'pitch': high_notes(voice, output_rate)}
    else:
        if isolated:
            if parameters['pitch']:
                result = librosa.effects.pitch_shift(result, sr=output_rate, n_steps=-parameters['pitch'])
            length = min(len(result), round(len(vocal_guide) * output_rate / rate))
            result = result[:length] * vocal_gate(vocal_guide, None, rate, lead_frames, length, output_rate)
        peak = float(np.abs(result).max())
        if peak > .9999:
            result *= .9999 / peak
        performance = ({'vocal': frame_envelope(result, output_rate), 'backing': None} if parameters['kind'] == 'hum'
                       else {'vocal': None, 'backing': frame_envelope(result, output_rate)})
    sf.write(config['output'], result, output_rate, subtype='PCM_16')
    Path(config['output'] + '.performance.json').write_text(json.dumps(performance, separators=(',', ':')), encoding='utf-8')


def mix_tracks(backing, vocal, backing_gain=1):
    import numpy as np
    backing = np.clip(backing * backing_gain, -.9999, .9999)
    vocal = np.clip(vocal, -.9999 - backing.min(axis=1), .9999 - backing.max(axis=1))
    return backing, vocal


def mix_backing(backing, vocal, backing_gain=1):
    bed, voice = mix_tracks(backing, vocal, backing_gain)
    return bed + voice[:, None]


def frame_rms(audio, step):
    import numpy as np
    power = audio ** 2 if audio.ndim == 1 else np.mean(audio ** 2, axis=1)
    sums = np.add.reduceat(power, np.arange(0, len(power), step))
    return np.sqrt(sums / np.minimum(step, len(power) - np.arange(0, len(power), step)))


def frame_envelope(audio, rate):
    import numpy as np
    rms = frame_rms(audio, round(.02 * rate))
    audible = rms[rms > .0025]
    return {'values': np.round(rms, 5).tolist(), 'step': .02, 'duration': len(audio) / rate,
            'reference': float(max(.025, np.percentile(audible, 85))) if audible.size else .025}


def high_notes(audio, rate):
    import numpy as np
    import pyworld as world
    if len(audio) < rate * .12:
        return None
    f0, _ = world.dio(np.ascontiguousarray(audio, dtype=np.float64), rate,
                      f0_floor=70, f0_ceil=1000, frame_period=40)
    voiced = f0 > 0
    if voiced.sum() < 5:
        return None
    median = np.median(f0[voiced])
    strength = np.zeros_like(f0)
    strength[voiced] = np.clip((12 * np.log2(f0[voiced] / median) - 1.25) / 4.75, 0, 1)
    return {'step': .04, 'values': np.round(strength, 3).tolist()}


def vocal_gate(guide, backing, rate, lead_frames, output_length=None, output_rate=None):
    import numpy as np
    if not len(guide):
        return np.zeros(0, dtype=np.float32)
    step = round(.04 * rate)
    vocal = frame_rms(guide, step)
    music = frame_rms(backing, step) if backing is not None else 0
    threshold = np.maximum(max(.0025, .04 * float(vocal.max())), .055 * music)
    gates = np.clip((vocal - threshold) / np.maximum(threshold, .0025), 0, 1)
    frames = np.arange(len(guide) if output_length is None else output_length) * (rate / (output_rate or rate))
    result = np.interp(frames, np.arange(len(vocal)) * step + step / 2, gates).astype(np.float32)
    if lead_frames:
        result *= np.clip((frames - lead_frames) / (.04 * rate), 0, 1)
    return result


if __name__ == '__main__':
    main()
