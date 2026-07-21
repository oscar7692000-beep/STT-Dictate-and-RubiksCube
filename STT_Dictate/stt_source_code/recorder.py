import queue
import sys
import threading
import time

import numpy as np
import sounddevice as sd


def list_audio_devices():
    devices = sd.query_devices()
    rows = []
    for i, dev in enumerate(devices):
        if dev["max_input_channels"] > 0:
            rows.append((i, dev["name"], dev["max_input_channels"], int(dev["default_samplerate"])))
    return rows


def print_audio_devices():
    rows = list_audio_devices()
    if not rows:
        print("找不到任何輸入裝置")
        return
    print("=== 可用的音訊輸入裝置 ===")
    for idx, name, channels, rate in rows:
        print(f"  [{idx}] {name}  ({channels} ch, {rate} Hz)")
    default = sd.default.device
    print(f"\n預設輸入裝置: {default}")
    return rows


class AudioRecorder:
    def __init__(self, device=None, samplerate=16000, channels=1,
                 blocksize=None, dtype=np.float32):
        self.device = device
        self.samplerate = samplerate
        self.channels = channels
        self.blocksize = blocksize or samplerate  # default 1s blocks
        self.dtype = dtype

        self._queue = queue.Queue()
        self._stream = None
        self._running = False
        self._paused = False
        self._lock = threading.Lock()

    @property
    def is_running(self):
        return self._running

    @property
    def is_paused(self):
        return self._paused

    def _callback(self, indata, frames, time_info, status):
        if status:
            print(f"音訊狀態: {status}", file=sys.stderr)
        if not self._paused:
            self._queue.put(indata.copy())

    def start(self):
        if self._running:
            return
        self._running = True
        self._paused = False
        self._stream = sd.InputStream(
            device=self.device,
            channels=self.channels,
            samplerate=self.samplerate,
            callback=self._callback,
            blocksize=self.blocksize,
            dtype=self.dtype,
        )
        self._stream.start()

    def stop(self):
        self._running = False
        if self._stream:
            self._stream.stop()
            self._stream.close()
            self._stream = None
        while not self._queue.empty():
            try:
                self._queue.get_nowait()
            except queue.Empty:
                break

    def pause(self):
        self._paused = True

    def resume(self):
        self._paused = False

    def read_chunk(self, timeout=0.5):
        try:
            return self._queue.get(timeout=timeout)
        except queue.Empty:
            return None

    def read_all_available(self):
        chunks = []
        while not self._queue.empty():
            try:
                chunks.append(self._queue.get_nowait())
            except queue.Empty:
                break
        if chunks:
            return np.concatenate(chunks, axis=0)
        return None


class VoiceActivityDetector:
    def __init__(self, threshold=0.01, min_energy=0.005):
        self.threshold = threshold
        self.min_energy = min_energy

    def is_speech(self, audio: np.ndarray) -> bool:
        if len(audio) == 0:
            return False
        rms = np.sqrt(np.mean(audio.astype(np.float32) ** 2))
        return rms >= self.threshold

    def get_energy(self, audio: np.ndarray) -> float:
        if len(audio) == 0:
            return 0.0
        return float(np.sqrt(np.mean(audio.astype(np.float32) ** 2)))
