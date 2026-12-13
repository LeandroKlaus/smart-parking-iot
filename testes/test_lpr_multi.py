"""Testes isolados: nenhuma webcam ou API operacional e acessada."""
import json
from pathlib import Path
import sys
import tempfile
import threading
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'sensors' / 'lpr'))
import lpr_multi as multi
import numpy as np


def args(**overrides):
    values = dict(confirm=2, interval=.005, min_conf=.3, cooldown=20,
                  ocr_threads=2, api='http://isolated.invalid')
    values.update(overrides)
    return SimpleNamespace(**values)


def state(index, local):
    return multi.CameraState(dict(camera=index, regions=[dict(local=local, x=0, y=0, width=1, height=1)]))


def update(camera, value=0):
    with camera.lock:
        camera.frame = np.full((10, 10, 3), value, dtype=np.uint8)
        camera.seq += 1
        camera.captured = time.monotonic()
        camera.error = ''


def wait_for(condition, timeout=2):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if condition():
            return True
        time.sleep(.005)
    return False


class MultiCameraTests(unittest.TestCase):
    def test_config_rejects_duplicate_device_and_point(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'cameras.json'
            for cameras in ([dict(camera=0, local='A-01'), dict(camera=0, local='A-02')],
                            [dict(camera=0, local='A-01'), dict(camera=1, local='A-01')],
                            [dict(camera=True, local='A-01')]):
                path.write_text(json.dumps(dict(cameras=cameras)), encoding='utf-8')
                with self.assertRaises(ValueError):
                    multi.load_cameras(path)

    def test_config_resolves_regions_relative_to_json(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            (path / 'roi.json').write_text(json.dumps(dict(regions=[dict(local='A-03', x=0, y=0, width=1, height=1)])))
            (path / 'cameras.json').write_text(json.dumps(dict(cameras=[dict(camera=2, regions='roi.json')])))
            self.assertEqual(multi.load_cameras(path / 'cameras.json')[0]['regions'][0]['local'], 'A-03')

    def test_blocked_camera_does_not_stop_other_capture(self):
        slow, fast = state(0, 'entrada'), state(1, 'A-02')
        stop, blocked = threading.Event(), threading.Event()
        released = []

        class FakeCapture:
            def __init__(self, index):
                self.index = index

            def isOpened(self):
                return True

            def read(self):
                if self.index == 0:
                    blocked.set()
                    stop.wait(2)
                else:
                    time.sleep(.005)
                return True, np.zeros((10, 10, 3), dtype=np.uint8)

            def release(self):
                released.append(self.index)

        threads = [threading.Thread(target=multi.capture, args=(None, c, stop),
                                    kwargs={'opener': lambda _, index: FakeCapture(index)}) for c in (slow, fast)]
        try:
            for thread in threads:
                thread.start()
            self.assertTrue(blocked.wait(1))
            self.assertTrue(wait_for(lambda: fast.seq >= 10))
            self.assertEqual(slow.seq, 0)
        finally:
            stop.set()
            for thread in threads:
                thread.join(2)
        self.assertCountEqual(released, [0, 1])

    def test_slow_ocr_keeps_latest_frame_and_routes_each_point(self):
        cameras = [state(0, 'entrada'), state(1, 'A-02')]
        stop = threading.Event()
        calls, results = [], []
        for i, c in enumerate(cameras):
            update(c, i)
        def read(reader, image, confidence):
            calls.append(int(image[0, 0, 0]))
            time.sleep(.025)
            return ['ABC1D23' if image[0, 0, 0] == 0 else 'DEF4G56'], []
        publisher = SimpleNamespace(submit=lambda local, plate, *rest: results.append((local, plate)))
        status = {}
        fake_cv = SimpleNamespace(COLOR_BGR2GRAY=0, cvtColor=lambda frame, _: frame)
        with patch.dict(sys.modules, torch=SimpleNamespace(set_num_threads=lambda _: None)):
            worker = threading.Thread(target=multi.recognize,
                args=(args(), cameras, stop, publisher, status),
                kwargs=dict(reader_factory=lambda: object(), read=read, cv2=fake_cv))
            worker.start()
            try:
                for _ in range(40):
                    for i, c in enumerate(cameras):
                        update(c, i)
                    time.sleep(.005)
                self.assertTrue(wait_for(lambda: {'entrada', 'A-02'} <= {local for local, _ in results}))
                self.assertGreater(cameras[0].seq, len(calls))
                self.assertTrue(all(plate == {'entrada': 'ABC1D23', 'A-02': 'DEF4G56'}[local] for local, plate in results))
                self.assertNotIn('error', status)
            finally:
                stop.set()
                worker.join(2)

    def test_inference_can_outlast_capture_ttl_while_video_stays_live(self):
        camera = state(0, 'A-01')
        stop = threading.Event()
        results = []
        update(camera)
        def feed():
            while not stop.wait(.003):
                update(camera)
        def read(*_):
            time.sleep(.04)  # Maior que TTL de captura; menor que TTL do resultado.
            return ['ABC1D23'], []
        publisher = SimpleNamespace(submit=lambda local, plate, *rest: results.append((local, plate)))
        fake_cv = SimpleNamespace(COLOR_BGR2GRAY=0, cvtColor=lambda frame, _: frame)
        with patch.dict(sys.modules, torch=SimpleNamespace(set_num_threads=lambda _: None)), \
                patch.object(multi, 'FRESH_SECONDS', .02), patch.object(multi, 'OCR_RESULT_SECONDS', .2):
            feeder = threading.Thread(target=feed)
            worker = threading.Thread(target=multi.recognize,
                args=(args(), [camera], stop, publisher, {}),
                kwargs=dict(reader_factory=lambda: object(), read=read, cv2=fake_cv))
            feeder.start(); worker.start()
            try:
                self.assertTrue(wait_for(lambda: bool(results)))
                self.assertEqual(results[0], ('A-01', 'ABC1D23'))
                self.assertGreater(camera.seq, 2)
            finally:
                stop.set(); feeder.join(1); worker.join(1)

    def test_http_is_separate_coalesces_pending_and_respects_cooldown(self):
        c = state(0, 'A-02')
        update(c)
        stop, request_started, release_request = threading.Event(), threading.Event(), threading.Event()
        publisher = multi.Publisher(args(), [c], stop)
        requests = []
        def post(api, plate, local):
            requests.append((local, plate))
            request_started.set()
            release_request.wait(1)
            return {'ok': True}
        publisher.submit('A-02', 'ABC1D23', c, 0, c.captured)
        with patch.object(multi, 'post_lpr', post), patch.object(multi, 'heartbeat', lambda *a: None):
            worker = threading.Thread(target=publisher.run)
            worker.start()
            try:
                self.assertTrue(request_started.wait(1))
                for _ in range(50):
                    publisher.submit('A-02', 'ABC1D23', c, 0, c.captured)
                    update(c)
                self.assertEqual(publisher.pending, {})
                release_request.set()
                self.assertTrue(wait_for(lambda: bool(publisher.sent)))
                publisher.submit('A-02', 'ABC1D23', c, 0, c.captured)
                self.assertEqual(publisher.pending, {})
                self.assertEqual(len(requests), 1)
            finally:
                release_request.set()
                stop.set()
                worker.join(2)

    def test_stale_and_reconnected_frames_are_never_published(self):
        c = state(0, 'A-02')
        update(c)
        stop = threading.Event()
        publisher = multi.Publisher(args(), [c], stop)
        publisher.submit('A-02', 'ABC1D23', c, 0, c.captured - 10)
        with patch.object(multi, 'post_lpr') as post, patch.object(multi, 'heartbeat', lambda *a: None):
            worker = threading.Thread(target=publisher.run)
            worker.start()
            try:
                self.assertTrue(wait_for(lambda: not publisher.pending and publisher.inflight is None))
                with c.lock:
                    c.generation += 1
                publisher.submit('A-02', 'DEF4G56', c, 0, c.captured)
                self.assertTrue(wait_for(lambda: not publisher.pending and publisher.inflight is None))
                post.assert_not_called()
            finally:
                stop.set()
                worker.join(2)


if __name__ == '__main__':
    unittest.main()
