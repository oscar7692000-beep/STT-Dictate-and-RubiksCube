import ctypes
import os
import sys
import threading
import time

import numpy as np
import sounddevice as sd

def _find_diff(s1, s2):
    if not s1 or not s2 or s1 == s2:
        return None
    i = 0
    while i < len(s1) and i < len(s2) and s1[i] == s2[i]:
        i += 1
    j1 = len(s1) - 1
    j2 = len(s2) - 1
    while j1 >= i and j2 >= i and s1[j1] == s2[j2]:
        j1 -= 1
        j2 -= 1
    wrong = s1[i:j1+1].strip()
    correct = s2[i:j2+1].strip()
    if wrong and correct and len(wrong) <= 8 and len(correct) <= 8:
        return wrong, correct
    return None

def _save_custom_correction(wrong, correct):
    try:
        import sys
        exe_dir = os.path.dirname(sys.executable) if getattr(sys, "frozen", False) else os.getcwd()
        dict_path = os.path.join(exe_dir, "字典對照表.txt")
        existing = set()
        if os.path.exists(dict_path):
            with open(dict_path, "r", encoding="utf-8") as f:
                for line in f:
                    if "=" in line:
                        existing.add(line.strip())
        rule = f"{wrong}={correct}"
        if rule not in existing:
            with open(dict_path, "a", encoding="utf-8") as f:
                f.write(f"\n{rule}\n")
    except Exception:
        pass


_dwm = ctypes.windll.dwmapi if sys.platform == "win32" else None
_UXTHEME = ctypes.windll.uxtheme if sys.platform == "win32" else None
_user32 = ctypes.windll.user32 if sys.platform == "win32" else None
_kernel32 = ctypes.windll.kernel32 if sys.platform == "win32" else None

PROMPT = (
    "以下是繁體中文的語音辨識內容："
    "法務部矯正署 監獄行刑法 羈押法 受刑人 收容人 被告 法官 檢察官 辯護人 "
    "假釋 撤銷假釋 保護管束 累進處遇 戒護 舍房 作業 接見 懇親 戒具 腳鐐 手銬 "
    "違禁物品 搜檢 脫逃 暴行 騷動 暴動 自殘 保外醫治 停止羈押 撤銷羈押 "
    "具保 責付 限制住居 抗告 駁回 聲請 裁定 判決 上訴 緩刑 累犯 自首 減刑 "
    "沒收 扣押 搜索 指認 偵查 起訴 不起訴 緩起訴 地方法院 行政訴訟 "
    "典獄長 看守所 外役監 戒治所 更生保護 修復式司法 書記官 法警 觀護人 "
    "椎間盤突出 骨折 物理治療 復健 運動治療 電療 超音波注射 關節沾黏 "
    "縮唇呼吸 肺功能 肌力訓練 平衡訓練 步態訓練 輔具 義肢 矯具 支架 "
    "輪椅 拐杖 助行器"
)

CORRECTIONS = [
    ("最艱難突出", "椎間盤突出"), ("最簡單突出", "椎間盤突出"),
    ("最艱難", "椎間盤"), ("最簡單", "椎間盤"),
    ("警椎", "頸椎"), ("腰錐", "腰椎"), ("鼓盆", "骨盆"),
    ("西蓋", "膝蓋"), ("間關節", "肩關節"), ("走關節", "肘關節"),
    ("寬關節", "髖關節"), ("懷關節", "踝關節"),
    ("物理智障", "物理治療"), ("物理治障", "物理治療"),
    ("附近", "復健"), ("副件", "復健"),
    ("店療", "電療"), ("操音波", "超音波"),
    ("關鍵沾黏", "關節沾黏"), ("說純呼吸", "縮唇呼吸"),
    ("廢功能", "肺功能"), ("激烈訓練", "肌力訓練"),
    ("很恨訓練", "平衡訓練"), ("不態訓練", "步態訓練"),
    ("父具", "輔具"), ("一支", "義肢"), ("角具", "矯具"),
    ("隻架", "支架"), ("倫疑", "輪椅"), ("怪杖", "拐杖"),
    ("住行器", "助行器"), ("界護科", "戒護科"),
    ("客房", "舍房"), ("見見", "接見"), ("肯親", "懇親"),
    ("假使", "假釋"), ("類進處遇", "累進處遇"),
    ("包管速", "保護管束"), ("跟生保護", "更生保護"),
    ("修復是司法", "修復式司法"), ("犯罪被愛人", "犯罪被害人"),
    ("兼察官", "檢察官"), ("輸記官", "書記官"),
    ("法經", "法警"), ("關護人", "觀護人"),
    ("點預算", "典獄長"), ("看手手", "看守所"),
    ("外衣間", "外役監"), ("界之所", "戒治所"),
    ("獨品處遇", "毒品處遇"),
]


def _to_traditional(text):
    try:
        from opencc import OpenCC
        return OpenCC("s2t").convert(text)
    except Exception:
        return text


def _post_process(text):
    if not text:
        return text
    
    # 載入使用者自訂的「字典對照表.txt」
    custom_corrections = []
    try:
        import sys
        exe_dir = os.path.dirname(sys.executable) if getattr(sys, "frozen", False) else os.getcwd()
        dict_path = os.path.join(exe_dir, "字典對照表.txt")
        if os.path.exists(dict_path):
            with open(dict_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and "=" in line and not line.startswith("#"):
                        parts = line.split("=", 1)
                        custom_corrections.append((parts[0].strip(), parts[1].strip()))
    except Exception:
        pass

    # 優先套用使用者自訂對照表
    for wrong, correct in custom_corrections:
        text = text.replace(wrong, correct)

    # 套用內建對照表
    for wrong, correct in CORRECTIONS:
        text = text.replace(wrong, correct)
    return text


def _normalize_audio(audio):
    audio = audio.astype(np.float32).flatten()
    peak = np.max(np.abs(audio))
    if peak > 0:
        audio = audio / peak * 0.95
    return audio


def _load_whisper(model_name):
    """嘗試載入 faster-whisper，失敗則退回 whisper"""
    try:
        from faster_whisper import WhisperModel
        if model_name == "breeze-asr-25":
            model = WhisperModel("MediaTek-Research/Breeze-ASR-25", device="cpu", compute_type="int8")
        else:
            model = WhisperModel(model_name, device="cpu", compute_type="int8")
        return model, True
    except Exception:
        import whisper
        model = whisper.load_model(model_name, device="cpu")
        return model, False


def _do_transcribe(model, use_faster, audio, language, prompt, beam_size=8):
    """統一的辨識流程 — 高精度設定"""
    audio = _normalize_audio(audio)
    try:
        if use_faster:
            segments, info = model.transcribe(
                audio, language=language, beam_size=beam_size,
                repetition_penalty=1.3, no_repeat_ngram_size=3,
                condition_on_previous_text=False,
                initial_prompt=prompt,
                vad_filter=False,
                word_timestamps=False,
            )
            text = " ".join(s.text.strip() for s in segments)
        else:
            result = model.transcribe(
                audio, language=language, fp16=False,
                beam_size=beam_size, best_of=5, temperature=0.0,
                initial_prompt=prompt,
                condition_on_previous_text=False,
                vad_filter=False,
            )
            text = result["text"].strip()
        text = _to_traditional(text)
        text = _post_process(text)
        return text
    except Exception as e:
        print(f"  辨識錯誤: {e}", file=sys.stderr)
        return ""


def _type_into_active(text):
    if not text or not _user32:
        return
    try:
        import pyperclip
        old = pyperclip.paste()
        pyperclip.copy(text)
        time.sleep(0.05)
        import pyautogui
        pyautogui.hotkey("ctrl", "v")
        time.sleep(0.05)
        pyperclip.copy(old)
    except Exception:
        pass


def _apply_rounded_corners(hwnd):
    if not _dwm:
        return
    DWMWA_WINDOW_CORNER_PREFERENCE = 33
    DWMWCP_ROUND = 2
    _dwm.DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE,
                               ctypes.byref(ctypes.c_int(DWMWCP_ROUND)), ctypes.c_int(4))


def _apply_acrylic(hwnd):
    try:
        from ctypes import wintypes
        SetWindowCompositionAttribute = _user32.SetWindowCompositionAttribute
        class ACCENTPOLICY(ctypes.Structure):
            _fields_ = [("AccentState", wintypes.DWORD), ("AccentFlags", wintypes.DWORD),
                        ("GradientColor", wintypes.DWORD), ("AnimationId", wintypes.DWORD)]
        accent = ACCENTPOLICY(AccentState=3, AccentFlags=2, GradientColor=0x44000000, AnimationId=0)
        class WINCOMPATTRDATA(ctypes.Structure):
            _fields_ = [("Attribute", wintypes.DWORD), ("Data", ctypes.POINTER(ACCENTPOLICY)),
                        ("SizeOfData", ctypes.c_size_t)]
        data = WINCOMPATTRDATA(Attribute=19, Data=ctypes.pointer(accent), SizeOfData=ctypes.sizeof(ACCENTPOLICY))
        SetWindowCompositionAttribute(hwnd, ctypes.byref(data))
    except Exception:
        pass


# ─────────────────────────────────────────────
#  語音打字機（純背景，無視窗介面）
# ─────────────────────────────────────────────
class VoiceDictate:
    MOD_HOTKEY = 0x0002 | 0x0004   # MOD_CONTROL | MOD_SHIFT
    VK_S = 0x53
    HOTKEY_ID = 1
    WM_HOTKEY = 0x0312

    def __init__(self, model_name="breeze-asr-25", language="zh", initial_prompt=None):
        self.model_name = model_name
        self.language = language
        self.initial_prompt = initial_prompt or PROMPT
        self._model = None
        self._use_faster = False
        self._listening = False
        self._busy = False
        self._audio_buffer = []
        self._running = False

    def _ensure_model(self):
        if self._model is not None:
            return
        print(f"載入模型 ({self.model_name}) ...", flush=True)
        sys.stdout.flush()
        self._model, self._use_faster = _load_whisper(self.model_name)
        print("模型就緒", flush=True)

    def _start_listen(self):
        if self._busy or self._listening:
            return
        self._listening = True
        self._audio_buffer = []
        print("\n● 錄音中... 請開始講話", flush=True)

    def _stop_listen(self):
        if not self._listening:
            return
        self._listening = False
        self._busy = True
        print("  辨識中...", end=" ", flush=True)

        audio = np.concatenate(self._audio_buffer) if self._audio_buffer else np.array([], dtype=np.float32)
        self._audio_buffer = []

        if len(audio) < 16000:
            print("(太短，略過)", flush=True)
            self._busy = False
            return

        text = _do_transcribe(self._model, self._use_faster, audio,
                              self.language, self.initial_prompt)
        if text:
            print(f"→ {text}", flush=True)
            _type_into_active(text)
        else:
            print("(無內容)", flush=True)
        self._busy = False

    def _listen_loop(self):
        rate = 16000
        with sd.InputStream(samplerate=rate, channels=1, dtype=np.float32) as stream:
            while self._listening:
                try:
                    chunk, _ = stream.read(int(rate * 0.2))
                    self._audio_buffer.append(chunk.flatten())
                except Exception:
                    break

    def _on_hotkey(self):
        if self._busy:
            return
        if self._listening:
            threading.Thread(target=self._stop_listen, daemon=True).start()
        else:
            self._start_listen()
            threading.Thread(target=self._listen_loop, daemon=True).start()

    def _hotkey_loop(self):
        """用 GetAsyncKeyState 輪詢 Ctrl+Shift+S（比 RegisterHotKey 更穩定）"""
        user32 = _user32
        MOD_CONTROL = 0x0002
        MOD_SHIFT = 0x0004
        VK_S = 0x53
        was_pressed = False

        print("  熱鍵監聽中...", flush=True)

        while self._running:
            ctrl = user32.GetAsyncKeyState(0x11) & 0x8000   # VK_CONTROL
            shift = user32.GetAsyncKeyState(0x10) & 0x8000  # VK_SHIFT
            s = user32.GetAsyncKeyState(VK_S) & 0x8000      # VK_S
            pressed = bool(ctrl and shift and s)

            if pressed and not was_pressed:
                self._on_hotkey()
            was_pressed = pressed
            time.sleep(0.05)

    def run(self):
        self._ensure_model()
        self._running = True

        t = threading.Thread(target=self._hotkey_loop, daemon=True)
        t.start()

        print()
        print("=" * 44)
        print("  語音打字機已啟動 (VoiceDictate)")
        print("=" * 44)
        print("  ● 全域熱鍵: Ctrl+Shift+S")
        print()
        print("  1. 切換到 Word / LINE / 任何應用程式")
        print("  2. 按 Ctrl+Shift+S 開始錄音")
        print("  3. 講話...")
        print("  4. 再按 Ctrl+Shift+S 停止 → 文字自動貼上")
        print("  5. Ctrl+C 結束程式")
        print("=" * 44)
        print(flush=True)

        try:
            while self._running:
                time.sleep(0.5)
        except KeyboardInterrupt:
            print("\n結束", flush=True)


# ─────────────────────────────────────────────
#  GUI 疊加層（原版 DictateOverlay）
# ─────────────────────────────────────────────
class DictateOverlay:
    """桌面疊加層 + 熱鍵開關，保留完整原版介面"""

    def __init__(self, model_name="small", language="zh", initial_prompt=None):
        import tkinter as tk
        self._tk = tk
        self.model_name = model_name
        self.language = language
        self.initial_prompt = initial_prompt or PROMPT
        self._model_choices = ["tiny", "base", "small", "medium", "breeze-asr-25"]
        self._model_idx = self._model_choices.index(model_name) if model_name in self._model_choices else 1
        self._listening = False
        self._audio_buffer = []
        self._model = None
        self._use_faster = False
        self._root = None
        self._start_event = threading.Event()
        self._quit_event = threading.Event()
        self._last_text = ""
        self._busy = False

    @staticmethod
    def _logo_path():
        candidates = [os.getcwd()]
        if getattr(sys, "frozen", False):
            candidates.insert(0, os.path.dirname(sys.executable))
            candidates.append(os.path.join(os.path.dirname(sys.executable), "_internal"))
        for c in candidates:
            p = os.path.join(c, "logo.png")
            if os.path.isfile(p):
                return p
        return os.path.join(candidates[0], "logo.png")

    def _load_model(self):
        if self._model is not None:
            return
        self._model, self._use_faster = _load_whisper(self.model_name)

    def _switch_model(self):
        if self._busy or self._listening:
            return
        self._model_idx = (self._model_idx + 1) % len(self._model_choices)
        new_name = self._model_choices[self._model_idx]
        self.model_name = new_name
        self._model = None
        self._load_model()
        display_name = "breeze" if new_name == "breeze-asr-25" else new_name
        self._model_btn.configure(text=display_name)

    def _transcribe(self, audio):
        return _do_transcribe(self._model, self._use_faster, audio,
                              self.language, self.initial_prompt)

    def _to_traditional(self, text):
        return text

    def _make_btn(self, parent, text, cmd, fg="#fff", bg="#1a2744",
                  hbg="#2a3a5a", padx=10, pady=4):
        tk = self._tk
        return tk.Button(parent, text=text, command=cmd,
                         bg=bg, fg=fg, bd=0, padx=padx, pady=pady,
                         cursor="hand2", font=("Microsoft JhengHei", 8),
                         activebackground=hbg, activeforeground=fg,
                         relief=tk.FLAT, highlightthickness=0)

    def _build_ui(self):
        tk = self._tk
        self._root = tk.Tk()
        self._root.title("語音輸入系統")
        self._root.overrideredirect(True)
        self._root.attributes("-topmost", True)
        self._root.configure(bg="#0a1628")
        try:
            from PIL import Image, ImageTk
            icon_img = ImageTk.PhotoImage(Image.open(self._logo_path()).resize((32, 32), Image.LANCZOS))
            self._root.iconphoto(True, icon_img)
        except Exception:
            pass
        w, h = 400, 140
        sw = self._root.winfo_screenwidth()
        self._root.geometry(f"{w}x{h}+{sw-w-30}+80")
        self._root.bind("<Button-1>", self._start_move)
        self._root.bind("<B1-Motion>", self._on_move)

        self._root.update_idletasks()
        hwnd = _user32.GetParent(ctypes.c_int(self._root.winfo_id())) if _user32 else None
        if hwnd:
            _apply_rounded_corners(hwnd)
            _apply_dark_titlebar(hwnd)

        gold = "#D4AF37"
        navy = "#0a1628"
        surface = "#101e36"
        white = "#f0f0f0"
        white_dim = "#aaa"

        outer = tk.Frame(self._root, bg=navy, padx=3, pady=3)
        outer.pack(fill=tk.BOTH, expand=True)
        border = tk.Frame(outer, bg=gold, padx=2, pady=2)
        border.pack(fill=tk.BOTH, expand=True)
        frame = tk.Frame(border, bg=surface, padx=14, pady=10)
        frame.pack(fill=tk.BOTH, expand=True)

        top = tk.Frame(frame, bg=surface)
        top.pack(fill=tk.X)

        self._indicator = tk.Canvas(top, width=10, height=10, bg=surface,
                                     highlightthickness=0, bd=0)
        self._indicator.pack(side=tk.LEFT, padx=(0, 6))
        self._dot = self._indicator.create_oval(1, 1, 10, 10, fill="#555", outline="")

        self._status = tk.Label(top, text="待命", bg=surface, fg=white_dim,
                                font=("Microsoft JhengHei", 11), anchor=tk.W)
        self._status.pack(side=tk.LEFT, fill=tk.X, expand=True)

        close_btn = tk.Button(top, text="✕", command=self._quit,
                              bg=surface, fg="#666", bd=0, padx=4, pady=0,
                              cursor="hand2", font=("Segoe UI", 9),
                              activebackground="#2a1a1a", activeforeground="#f66")
        close_btn.pack(side=tk.RIGHT)

        self._result = tk.Entry(frame, bg=surface, fg=white_dim,
                                insertbackground="white", bd=0,
                                highlightthickness=0,
                                font=("Microsoft JhengHei", 9))
        self._result.insert(0, "[Ctrl+Shift+S] 開始聽寫")
        self._result.pack(fill=tk.X, pady=(4, 0))
        self._result.bind("<Return>", lambda e: self._on_text_edited())

        sep = tk.Frame(frame, bg=gold, height=1)
        sep.pack(fill=tk.X, pady=(6, 6))

        btn_frame = tk.Frame(frame, bg=surface)
        btn_frame.pack(fill=tk.X)

        self._toggle_btn = self._make_btn(btn_frame, "🎤  開始聽寫", self._toggle,
                                          fg=gold, bg="#1a2744", hbg="#2a3a5a", padx=12)
        self._toggle_btn.pack(side=tk.LEFT)

        self._copy_btn = self._make_btn(btn_frame, "📋  複製", self._copy_text,
                                        fg=white, bg="#1a2744", hbg="#2a3a5a", padx=8)
        self._copy_btn.pack(side=tk.LEFT, padx=(6, 0))

        self._clear_btn = self._make_btn(btn_frame, "🗑  清除", self._clear_text,
                                         fg=white_dim, bg="#1a2744", hbg="#2a3a5a", padx=8)
        self._clear_btn.pack(side=tk.LEFT, padx=(6, 0))

        self._model_btn = self._make_btn(btn_frame, self.model_name, self._switch_model,
                                         fg=gold, bg="#1a2744", hbg="#2a3a5a", padx=8)
        self._model_btn.pack(side=tk.RIGHT)

        credit_frame = tk.Frame(frame, bg=surface)
        credit_frame.pack(fill=tk.X, pady=(6, 0))
        credit = tk.Label(credit_frame, text="created by LCT", bg=surface,
                          fg=gold, font=("Microsoft JhengHei", 7))
        credit.pack(side=tk.LEFT)

        self._try_hotkey()

    def _start_move(self, e): self._root.x, self._root.y = e.x, e.y
    def _on_move(self, e):
        x = self._root.winfo_x() + e.x - self._root.x
        y = self._root.winfo_y() + e.y - self._root.y
        self._root.geometry(f"+{x}+{y}")

    def _try_hotkey(self):
        try:
            import keyboard
            keyboard.add_hotkey("ctrl+shift+s", self._toggle)
        except Exception:
            pass

    def _toggle(self):
        if self._busy:
            return
        if self._listening:
            self._stop_listen()
        else:
            self._start_listen()

    def _set_result_text(self, text):
        self._result.delete(0, tk.END)
        self._result.insert(0, text)

    def _on_text_edited(self):
        edited_text = self._result.get()
        if not edited_text or edited_text in ["[Ctrl+Shift+S] 開始聽寫", "已清除", "無法辨識內容"]:
            return
        if self._last_text and edited_text != self._last_text:
            diff = _find_diff(self._last_text, edited_text)
            if diff:
                wrong, correct = diff
                _save_custom_correction(wrong, correct)
                self._last_text = edited_text
        self._paste_at_mouse(edited_text)

    def _clear_text(self):
        self._last_text = ""
        self._set_result_text("已清除")

    def _copy_text(self):
        edited_text = self._result.get()
        if not edited_text or edited_text in ["[Ctrl+Shift+S] 開始聽寫", "已清除", "無法辨識內容"]:
            return
        if self._last_text and edited_text != self._last_text:
            diff = _find_diff(self._last_text, edited_text)
            if diff:
                wrong, correct = diff
                _save_custom_correction(wrong, correct)
                self._last_text = edited_text
        try:
            import pyperclip
            pyperclip.copy(edited_text)
            self._set_result_text(f"📋  已複製：{edited_text[:45]}")
        except Exception:
            pass

    def _paste_at_mouse(self, text):
        if not text:
            return
        try:
            import pyperclip, pyautogui
            pyperclip.copy(text)
            self._root.withdraw()
            time.sleep(0.18)
            pyautogui.hotkey("ctrl", "v")
            time.sleep(0.08)
            self._root.deiconify()
            self._root.attributes("-topmost", True)
        except Exception:
            pass

    def _start_listen(self):
        self._listening = True
        self._audio_buffer = []
        self._toggle_btn.configure(text="⏹  停止錄音", fg="#ff6666")
        self._status.configure(text="錄音中... 請說話", fg="#ff6666")
        self._indicator.itemconfigure(self._dot, fill="#ff4444")
        self._start_event.set()

    def _stop_listen(self):
        self._listening = False
        self._busy = True
        self._toggle_btn.configure(text="🎤  開始聽寫", fg="#D4AF37")
        self._status.configure(text="辨識中...", fg="#D4AF37")
        self._indicator.itemconfigure(self._dot, fill="#D4AF37")

        audio = np.concatenate(self._audio_buffer) if self._audio_buffer else np.array([], dtype=np.float32)
        self._audio_buffer = []

        if len(audio) < 16000:
            self._status.configure(text="音訊太短，請再說一次", fg="#aaa")
            self._indicator.itemconfigure(self._dot, fill="#666")
            self._busy = False
            return

        self._root.update()
        text = self._transcribe(audio)
        self._last_text = text

        if text:
            self._paste_at_mouse(text)
            self._set_result_text(text)
        else:
            self._set_result_text("無法辨識內容")
        self._busy = False
        self._status.configure(text="待命", fg="#aaa")
        self._indicator.itemconfigure(self._dot, fill="#666")

    def _listen_loop(self):
        rate = 16000
        with sd.InputStream(samplerate=rate, channels=1, dtype=np.float32) as stream:
            while self._listening:
                try:
                    chunk, _ = stream.read(int(rate * 0.2))
                    self._audio_buffer.append(chunk.flatten())
                except Exception:
                    break

    def run(self):
        self._load_model()
        self._build_ui()

        def bg_listen():
            while not self._quit_event.is_set():
                self._start_event.wait()
                self._start_event.clear()
                if self._listening:
                    self._listen_loop()

        t = threading.Thread(target=bg_listen, daemon=True)
        t.start()
        self._root.protocol("WM_DELETE_WINDOW", self._quit)
        try:
            self._root.mainloop()
        except KeyboardInterrupt:
            self._quit()

    def _quit(self):
        self._listening = False
        self._start_event.set()
        self._quit_event.set()
        try:
            import keyboard
            keyboard.remove_hotkey("ctrl+shift+s")
        except Exception:
            pass
        if self._root:
            self._root.destroy()


# ─────────────────────────────────────────────
def run_dictate(**kwargs):
    app = DictateOverlay(**kwargs)
    app.run()


def run_voice_dictate(**kwargs):
    app = VoiceDictate(**kwargs)
    app.run()
