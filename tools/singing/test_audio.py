from pathlib import Path
import runpy

import numpy as np


CONVERSION = Path(__file__).resolve().parents[2] / 'apps/desktop/optional-modules/singing/conversion'


def test_separation_marks_ignore_silence_and_short_impulses():
    bounds = runpy.run_path(str(CONVERSION / 'separate.py'))['active_bounds']
    audio = np.zeros((1000, 2), dtype=np.float32)
    audio[20] = .5
    audio[300:700] = .2
    assert bounds(audio, 1000, -30) == {'start': .3, 'end': .7}
    assert bounds(np.zeros_like(audio), 1000, -30) is None


def test_mix_only_adds_center_vocal_and_limits_it_at_backing_headroom():
    mix = runpy.run_path(str(CONVERSION / 'worker.py'))['mix_backing']
    backing = np.array([[.1, -.05], [.95, .8], [.1, -.1]], dtype=np.float32)
    vocal = np.array([0, .2, .12], dtype=np.float32)
    result = mix(backing, vocal)
    np.testing.assert_array_equal(result[0], backing[0])
    np.testing.assert_allclose(result[:, 0] - result[:, 1], backing[:, 0] - backing[:, 1], atol=1e-7)
    assert abs(result).max() < 1


def test_backing_gain_is_independent_of_the_center_vocal():
    mix = runpy.run_path(str(CONVERSION / 'worker.py'))['mix_backing']
    backing = np.array([[.4, -.3], [.1, -.15]], dtype=np.float32)
    vocal = np.array([.22, -.25], dtype=np.float32)
    np.testing.assert_allclose(mix(backing, vocal, .4), backing * .4 + vocal[:, None])
    np.testing.assert_allclose(mix(backing, vocal, 0), np.repeat(vocal[:, None], 2, axis=1))


def test_manual_intro_and_low_level_backing_leak_do_not_drive_a_vocal_envelope():
    worker = runpy.run_path(str(CONVERSION / 'worker.py'))
    rate = 1000
    guide = np.full(rate, .005, dtype=np.float32)
    guide[100:300] = .4
    guide[600:800] = .2
    backing = np.full((rate, 2), .2, dtype=np.float32)
    gated = .25 * worker['vocal_gate'](guide, backing, rate, 500)
    assert not np.any(gated[:500])
    assert np.mean(gated[650:750]) > .2
    assert not np.any(gated[850:])
    assert max(worker['frame_envelope'](backing, rate)['values']) > .1
