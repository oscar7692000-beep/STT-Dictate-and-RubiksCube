import threading
import time
from typing import Callable, Optional

import numpy as np

from .recorder import AudioRecorder, VoiceActivityDetector
from .transcriber import Transcriber


class STTEngine:
    def __init__(self, recorder: AudioRecorder, transcriber: Transcriber,
                 vad: Optional[VoiceActivityDetector] = None,
                 chunk_seconds=5.0, min_speech_seconds=0.5,
                 on_transcript: Optional[Callable[[str, float, float], None]] = None):
        self.recorder = recorder
        self.transcriber = transcriber
        self.vad = vad or VoiceActivityDetector()
        self.chunk_seconds = chunk_seconds
        self.min_speech_seconds = min_speech_seconds
        self.on_transcript = on_transcript

        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._accumulated = ""
        self._chunk_samples = int(recorder.samplerate * chunk_seconds)

    @property
    def accumulated(self):
        return self._accumulated

    @property
    def is_running(self):
        return self._running

    def start(self):
        if self._running:
            return
        self._running = True
        self.recorder.start()
        self._thread = threading.Thread(target=self._process_loop, daemon=True)
        self._thread.start()

    def stop(self):
        self._running = False
        if self._thread:
            self._thread.join(timeout=3)
        self.recorder.stop()

    def pause(self):
        self.recorder.pause()

    def resume(self):
        self.recorder.resume()

    def _process_loop(self):
        buffer = np.array([], dtype=np.float32)
        speech_buffer = np.array([], dtype=np.float32)
        speech_duration = 0.0

        while self._running:
            chunk = self.recorder.read_chunk(timeout=0.2)
            if chunk is None:
                continue

            audio = chunk.flatten()
            energy = self.vad.get_energy(audio)

            if self.vad.is_speech(audio):
                speech_buffer = np.concatenate((speech_buffer, audio))
                speech_duration += len(audio) / self.recorder.samplerate
            else:
                if speech_duration >= self.min_speech_seconds and len(speech_buffer) > 0:
                    buffer = np.concatenate((buffer, speech_buffer))
                speech_buffer = np.array([], dtype=np.float32)
                speech_duration = 0.0

            while len(buffer) >= self._chunk_samples:
                chunk_audio = buffer[:self._chunk_samples]
                buffer = buffer[self._chunk_samples:]

                result = self.transcriber.transcribe(chunk_audio)
                text = result.get("text", "")
                if text:
                    self._accumulated += text + "\n"
                    segments = result.get("segments", [])
                    seg_start = segments[0]["start"] if segments else 0
                    seg_end = segments[-1]["end"] if segments else 0
                    if self.on_transcript:
                        self.on_transcript(text, seg_start, seg_end)

            if len(buffer) > self.recorder.samplerate * 30:
                buffer = buffer[-self._chunk_samples:]


def create_engine(model_name="tiny", audio_device=None, language="zh",
                  chunk_seconds=5, silence_threshold=0.01,
                  on_transcript=None, use_faster=None,
                  traditional=True, beam_size=5, best_of=1,
                  temperature=0.0, initial_prompt=None,
                  condition_on_previous_text=True,
                  compute_device=None):
    recorder = AudioRecorder(device=audio_device)
    vad = VoiceActivityDetector(threshold=silence_threshold)
    transcriber = Transcriber(
        model_name=model_name,
        device=compute_device,
        language=language,
        traditional=traditional,
        beam_size=beam_size,
        best_of=best_of,
        temperature=temperature,
        initial_prompt=initial_prompt,
        condition_on_previous_text=condition_on_previous_text,
        use_faster=use_faster,
    )
    engine = STTEngine(
        recorder=recorder,
        transcriber=transcriber,
        vad=vad,
        chunk_seconds=chunk_seconds,
        on_transcript=on_transcript,
    )
    return engine
