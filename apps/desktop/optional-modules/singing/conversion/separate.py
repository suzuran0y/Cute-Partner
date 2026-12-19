"""Separate cached stereo audio locally and estimate useful timeline markers."""
import json
from pathlib import Path
import sys


def active_bounds(audio, rate, relative_db):
    import numpy as np
    hop = round(rate * .1)
    frames = np.pad(audio, ((0, (-len(audio)) % hop), (0, 0))).reshape(-1, hop, audio.shape[1])
    rms = np.sqrt(np.mean(frames ** 2, axis=(1, 2)))
    threshold = max(.001, float(np.max(rms)) * 10 ** (relative_db / 20))
    active = np.where(rms >= threshold)[0]
    if len(active) < 3:
        return None
    nearby = active[np.convolve((rms >= threshold).astype(int), np.ones(5), mode='same')[active] >= 3]
    if not len(nearby):
        return None
    return {'start': round(float(nearby[0]) * hop / rate, 2),
            'end': round(min(len(audio), float(nearby[-1] + 1) * hop) / rate, 2)}


def main(config_path):
    config = json.loads(Path(config_path).read_text(encoding='utf-8'))
    sys.path.insert(0, config['packages'])
    import numpy as np
    import soundfile as sf
    import torch
    from scipy.signal import resample_poly
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    torch.set_num_threads(4)
    model = get_model('955717e8', repo=Path(config['weights'])).eval()
    audio, rate = sf.read(config['source'], dtype='float32', always_2d=True)
    if rate != model.samplerate or audio.shape[1] != 2:
        raise ValueError('expected stereo audio at Demucs sample rate')
    mix = torch.from_numpy(audio.T.copy())
    ref = mix.mean(0)
    mean, std = ref.mean(), ref.std().clamp_min(1e-6)
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print(json.dumps({'stage': 'separation'}), flush=True)
    with torch.inference_mode():
        stems = apply_model(model, ((mix - mean) / std)[None], shifts=0, split=True, overlap=.25, device=device)[0]
    vocal = (stems[model.sources.index('vocals')].cpu() * std).numpy().T
    # The residual retains the stereo background and reconstructs the input with the estimated vocal.
    background = audio - vocal
    out_rate = 24000
    for name, stem in [('vocals', vocal), ('backing', background)]:
        sf.write(Path(config['output']) / (name + '.wav'), resample_poly(stem, 80, 147, axis=0), out_rate, subtype='FLOAT')
    sf.write(Path(config['output']) / 'original.wav', resample_poly(audio, 80, 147, axis=0), out_rate, subtype='PCM_16')
    timeline = {'song': active_bounds(audio, rate, -48), 'vocal': active_bounds(vocal, rate, -30)}
    (Path(config['output']) / 'timeline.json').write_text(json.dumps(timeline), encoding='utf-8')


if __name__ == '__main__':
    main(sys.argv[1])
