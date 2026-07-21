from typing import Optional

import numpy as np


TRADITIONAL_PROMPT = "以下是繁體中文的語音辨識內容："


def _to_traditional(text: str) -> str:
    try:
        from opencc import OpenCC
        converter = OpenCC("s2t")
        return converter.convert(text)
    except Exception:
        return text


def _post_process(text: str) -> str:
    """修正常見的中文 ASR 辨識錯誤"""
    if not text:
        return text
    corrections = [
        ("椎間盤突出", "椎間盤突出"),
        ("最艱難突出", "椎間盤突出"),
        ("最簡單突出", "椎間盤突出"),
        ("椎間盤", "椎間盤"),
        ("最艱難", "椎間盤"),
        ("最簡單", "椎間盤"),
        ("頸椎", "頸椎"),
        ("警椎", "頸椎"),
        ("警椎", "頸椎"),
        ("腰椎", "腰椎"),
        ("腰錐", "腰椎"),
        ("骨盆", "骨盆"),
        ("鼓盆", "骨盆"),
        ("膝蓋", "膝蓋"),
        ("西蓋", "膝蓋"),
        ("肩關節", "肩關節"),
        ("間關節", "肩關節"),
        ("肘關節", "肘關節"),
        ("走關節", "肘關節"),
        ("髖關節", "髖關節"),
        ("寬關節", "髖關節"),
        ("踝關節", "踝關節"),
        ("懷關節", "踝關節"),
        ("物理治療", "物理治療"),
        ("物理智障", "物理治療"),
        ("物理治障", "物理治療"),
        ("復健", "復健"),
        ("附近", "復健"),
        ("副件", "復健"),
        ("電療", "電療"),
        ("店療", "電療"),
        ("超音波", "超音波"),
        ("操音波", "超音波"),
        ("關節沾黏", "關節沾黏"),
        ("關鍵沾黏", "關節沾黏"),
        ("縮唇呼吸", "縮唇呼吸"),
        ("說純呼吸", "縮唇呼吸"),
        ("肺功能", "肺功能"),
        ("廢功能", "肺功能"),
        ("肌力訓練", "肌力訓練"),
        ("激烈訓練", "肌力訓練"),
        ("平衡訓練", "平衡訓練"),
        ("很恨訓練", "平衡訓練"),
        ("步態訓練", "步態訓練"),
        ("不態訓練", "步態訓練"),
        ("輔具", "輔具"),
        ("父具", "輔具"),
        ("義肢", "義肢"),
        ("一支", "義肢"),
        ("矯具", "矯具"),
        ("角具", "矯具"),
        ("支架", "支架"),
        ("隻架", "支架"),
        ("輪椅", "輪椅"),
        ("倫疑", "輪椅"),
        ("拐杖", "拐杖"),
        ("怪杖", "拐杖"),
        ("助行器", "助行器"),
        ("住行器", "助行器"),
        ("戒護科", "戒護科"),
        ("界護科", "戒護科"),
        ("舍房", "舍房"),
        ("客房", "舍房"),
        ("接見", "接見"),
        ("見見", "接見"),
        ("懇親", "懇親"),
        ("肯親", "懇親"),
        ("假釋", "假釋"),
        ("假使", "假釋"),
        ("累進處遇", "累進處遇"),
        ("類進處遇", "累進處遇"),
        ("保護管束", "保護管束"),
        ("包管速", "保護管束"),
        ("更生保護", "更生保護"),
        ("跟生保護", "更生保護"),
        ("修復式司法", "修復式司法"),
        ("修復是司法", "修復式司法"),
        ("犯罪被害人", "犯罪被害人"),
        ("犯罪被愛人", "犯罪被害人"),
        ("檢察官", "檢察官"),
        ("兼察官", "檢察官"),
        ("書記官", "書記官"),
        ("輸記官", "書記官"),
        ("法警", "法警"),
        ("法經", "法警"),
        ("觀護人", "觀護人"),
        ("關護人", "觀護人"),
        ("典獄長", "典獄長"),
        ("點預算", "典獄長"),
        ("看守所", "看守所"),
        ("看手手", "看守所"),
        ("外役監", "外役監"),
        ("外衣間", "外役監"),
        ("戒治所", "戒治所"),
        ("界之所", "戒治所"),
        ("少年矯正學校", "少年矯正學校"),
        ("毒品處遇", "毒品處遇"),
        ("獨品處遇", "毒品處遇"),
    ]
    for wrong, correct in corrections:
        text = text.replace(wrong, correct)
    return text


def _normalize_audio(audio: np.ndarray) -> np.ndarray:
    audio = audio.astype(np.float32)
    peak = np.max(np.abs(audio))
    if peak > 0:
        audio = audio / peak * 0.95
    return audio


class Transcriber:
    def __init__(self, model_name="tiny", device=None, language="zh",
                 compute_type="float32", traditional=True,
                 beam_size=5, best_of=1, temperature=0.0,
                 initial_prompt=None, condition_on_previous_text=True,
                 use_faster=None):
        self.model_name = model_name
        self.device = device
        self.language = language
        self.compute_type = compute_type
        self.traditional = traditional
        self.beam_size = beam_size
        self.best_of = best_of
        self.temperature = temperature
        self.initial_prompt = initial_prompt or TRADITIONAL_PROMPT
        self.condition_on_previous_text = condition_on_previous_text
        self._model = None
        self._backend = None
        if use_faster is None:
            try:
                import faster_whisper
                self._use_faster = True
            except ImportError:
                self._use_faster = False
        else:
            self._use_faster = use_faster

    def _load_model(self):
        if self._model is not None:
            return
        print(f"正在載入 Whisper 模型 ({self.model_name}) ...")
        import whisper
        self._model = whisper.load_model(self.model_name, device=self.device)
        self._backend = "whisper"
        print("模型載入完成")

    def _load_faster_model(self):
        if self._model is not None:
            return
        print(f"正在載入 faster-whisper 模型 ({self.model_name}) ...")
        from faster_whisper import WhisperModel
        if self.model_name == "breeze-asr-25":
            self._model = WhisperModel(
                "MediaTek-Research/Breeze-ASR-25",
                device=self.device or "auto",
                compute_type=self.compute_type,
            )
        else:
            self._model = WhisperModel(
                self.model_name,
                device=self.device or "auto",
                compute_type=self.compute_type,
            )
        self._backend = "faster-whisper"
        print("模型載入完成")

    def transcribe(self, audio: np.ndarray, use_faster=None,
                   language: Optional[str] = None,
                   word_timestamps=False) -> dict:
        if len(audio) == 0:
            return {"text": "", "segments": []}

        audio = _normalize_audio(audio)
        use_faster = self._use_faster if use_faster is None else use_faster

        if use_faster:
            self._load_faster_model()
            return self._transcribe_faster(audio, language, word_timestamps)
        else:
            self._load_model()
            return self._transcribe_whisper(audio, language, word_timestamps)

    def _to_traditional(self, text: str) -> str:
        is_chinese = self.language and self.language.startswith("zh")
        if self.traditional and is_chinese:
            text = _to_traditional(text)
        text = _post_process(text)
        return text

    def _transcribe_whisper(self, audio, language, word_timestamps):
        audio_float = audio.astype(np.float32).flatten()
        result = self._model.transcribe(
            audio_float,
            language=language or self.language,
            fp16=False,
            beam_size=self.beam_size,
            best_of=self.best_of,
            temperature=self.temperature,
            initial_prompt=self.initial_prompt,
            condition_on_previous_text=self.condition_on_previous_text,
            word_timestamps=word_timestamps,
            compression_ratio_threshold=2.4,
            logprob_threshold=-1.0,
        )
        text = self._to_traditional(result["text"].strip())
        segments = result.get("segments", [])
        for seg in segments:
            seg["text"] = self._to_traditional(seg["text"].strip())
        return {
            "text": text,
            "segments": segments,
            "language": result.get("language", self.language),
        }

    def _transcribe_faster(self, audio, language, word_timestamps):
        audio_float = audio.astype(np.float32).flatten()
        segments, info = self._model.transcribe(
            audio_float,
            language=language or self.language,
            beam_size=self.beam_size,
            best_of=self.best_of,
            temperature=self.temperature,
            initial_prompt=self.initial_prompt,
            word_timestamps=word_timestamps,
            vad_filter=True,
        )
        segments_list = list(segments)
        segs = []
        for seg in segments_list:
            seg_text = self._to_traditional(seg.text.strip())
            entry = {
                "start": seg.start,
                "end": seg.end,
                "text": seg_text,
            }
            if word_timestamps and seg.words:
                entry["words"] = [
                    {"word": w.word, "start": w.start, "end": w.end}
                    for w in seg.words
                ]
            segs.append(entry)
        full_text = " ".join(s["text"] for s in segs)
        return {
            "text": full_text.strip(),
            "segments": segs,
            "language": info.language,
        }

    def unload(self):
        self._model = None
        self._backend = None
