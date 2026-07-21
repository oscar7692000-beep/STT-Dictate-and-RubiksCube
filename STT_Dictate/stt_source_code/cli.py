import argparse
import sys
import time

from .engine import create_engine
from .export import Exporter
from .recorder import print_audio_devices


def _input_to_foreground(text: str, mode: str):
    if not text:
        return
    try:
        import pyperclip
        pyperclip.copy(text)
        if mode == "clipboard":
            import pyautogui
            time.sleep(0.05)
            pyautogui.hotkey("ctrl", "v")
        elif mode == "type":
            import pyautogui
            pyautogui.write(text, interval=0.01)
    except Exception as e:
        print(f"  輸入失敗: {e}", file=sys.stderr)


def _confirm_with_voice(engine, device=None):
    import numpy as np
    import sounddevice as sd
    print("\n需要使用語音輸入嗎？請回答「要」或「不用」")
    print("聆聽中... (4 秒)", end="", flush=True)

    duration = 4
    rate = 16000
    audio = sd.rec(int(duration * rate), samplerate=rate, channels=1,
                   device=device, dtype=np.float32)
    sd.wait()
    audio = audio.flatten()
    print(" 辨識中...", end="", flush=True)

    result = engine.transcriber.transcribe(audio, language="zh",
                                           word_timestamps=False)
    text = result.get("text", "").strip()
    print(f"\r您說: {text}\n")

    yes_words = {"要", "可以", "好", "是", "yes", "y"}
    no_words = {"不用", "不要", "no", "n"}
    for w in yes_words:
        if w in text:
            return True
    for w in no_words:
        if w in text:
            return False
    return False


def cmd_devices(args):
    print_audio_devices()


def cmd_live(args):
    exporter = Exporter(output_dir=args.output_dir)

    def on_transcript(text, start, end):
        ts = time.strftime("%H:%M:%S")
        print(f"[{ts}] {text}")
        if args.input_mode != "print":
            _input_to_foreground(text, args.input_mode)

    engine = create_engine(
        model_name=args.model,
        audio_device=args.device,
        language=args.language,
        chunk_seconds=args.chunk,
        silence_threshold=args.silence,
        use_faster=args.faster,
        traditional=not args.no_traditional,
        beam_size=args.beam_size,
        best_of=args.best_of,
        temperature=args.temperature,
        initial_prompt=args.prompt,
        condition_on_previous_text=True,
        on_transcript=on_transcript,
    )
    if engine.transcriber._use_faster:
        engine.transcriber.compute_type = "int8"

    if args.voice_start:
        engine.transcriber._load_faster_model() if engine.transcriber._use_faster else engine.transcriber._load_model()
        confirmed = _confirm_with_voice(engine, device=args.device)
        if not confirmed:
            print("取消語音輸入")
            return
        print("開始語音輸入！\n")

    mode_desc = {"print": "僅顯示", "clipboard": "剪貼簿+貼上", "type": "直接輸入"}
    print(f"\n即時語音辨識已啟動")
    print(f"  模型: {args.model} | 語言: {args.language} | 輸入: {mode_desc[args.input_mode]}")
    print(f"  beam_size={args.beam_size} | best_of={args.best_of} | temperature={args.temperature}")
    print("按 Ctrl+C 停止\n")

    try:
        engine.start()
        while engine.is_running:
            time.sleep(0.1)
    except KeyboardInterrupt:
        print("\n\n正在停止...")
    finally:
        engine.stop()

    text = engine.accumulated.strip()
    if not text:
        print("無辨識結果")
        return

    print("\n=== 完整逐字稿 ===")
    print(text)

    paths = exporter.export_txt(text, f"{args.output}.txt")
    print(f"\n已儲存: {paths}")


def cmd_transcribe(args):
    import soundfile as sf

    exporter = Exporter(output_dir=args.output_dir)

    print(f"正在載入音檔: {args.file}")
    audio, sr = sf.read(args.file)
    if len(audio.shape) > 1:
        audio = audio.mean(axis=1)

    from .transcriber import Transcriber

    transcriber = Transcriber(
        model_name=args.model,
        device=args.device,
        language=args.language,
        traditional=not args.no_traditional,
        beam_size=args.beam_size,
        best_of=args.best_of,
        temperature=args.temperature,
        initial_prompt=args.prompt,
        condition_on_previous_text=True,
    )

    print("正在辨識...")
    result = transcriber.transcribe(
        audio.astype(np.float32),
        use_faster=args.faster,
        word_timestamps=args.word_timestamps,
    )

    text = result.get("text", "")
    segments = result.get("segments", [])

    if not segments:
        segments = [{"start": 0, "end": len(audio) / sr, "text": text}]

    paths = exporter.export_all(text, segments, basename=args.output)

    print(f"\n=== 辨識結果 ({result.get('language', '?')}) ===")
    print(text)
    print("\n已儲存:")
    for fmt, p in paths.items():
        print(f"  [{fmt}] {p}")


def main():
    parser = argparse.ArgumentParser(description="STT Live — 即時語音轉文字工具")
    parser.add_argument("--output", "-o", default="transcript",
                        help="輸出檔名 (不含副檔名)")
    parser.add_argument("--output-dir", default=".",
                        help="輸出目錄")

    subparsers = parser.add_subparsers(dest="command", help="子命令")

    dev_parser = subparsers.add_parser("devices", help="列出可用裝置")

    live_parser = subparsers.add_parser("live", help="即時語音辨識")
    live_parser.add_argument("--model", default="tiny",
                             choices=["tiny", "base", "small", "medium", "breeze-asr-25"],
                             help="Whisper 模型大小 (越大越準但越慢; CPU 建議 tiny/base, breeze-asr-25中英夾雜最佳)")
    live_parser.add_argument("--device", type=str, default=None,
                             help="輸入裝置 ID")
    live_parser.add_argument("--language", default="zh",
                             help="語言代碼 (預設: zh)")
    live_parser.add_argument("--chunk", type=int, default=5,
                             help="音訊區塊秒數")
    live_parser.add_argument("--silence", type=float, default=0.01,
                             help="靜音門檻值")
    live_parser.add_argument("--faster", action="store_true",
                             help="使用 faster-whisper")
    live_parser.add_argument("--input-mode", default="clipboard",
                             choices=["print", "clipboard", "type"],
                             help="輸入模式: print=僅顯示, clipboard=複製+貼上, type=直接輸入")
    live_parser.add_argument("--no-traditional", action="store_true",
                             help="關閉簡轉繁轉換")
    live_parser.add_argument("--beam-size", type=int, default=5,
                             help="Beam search 寬度 (預設: 5, 越大越準)")
    live_parser.add_argument("--best-of", type=int, default=1,
                             help="候選數 (預設: 1; CPU 建議 1, GPU 可設 5)")
    live_parser.add_argument("--temperature", type=float, default=0.0,
                             help="取樣溫度 (預設: 0.0, 越低越確定)")
    live_parser.add_argument("--prompt", type=str, default=None,
                             help="自訂提示詞 (預設: 繁體中文提示)")
    live_parser.add_argument("--no-preprocess", action="store_true",
                             help="關閉音訊前處理 (正規化)")
    live_parser.add_argument("--voice-start", action="store_true",
                             help="啟動後先語音詢問「要不要用」，回答「要」才開始")

    tx_parser = subparsers.add_parser("transcribe", help="批次轉錄音檔")
    tx_parser.add_argument("file", help="音檔路徑")
    tx_parser.add_argument("--model", default="base",
                           choices=["tiny", "base", "small", "medium", "breeze-asr-25"],
                           help="Whisper 模型大小 (breeze-asr-25中英夾雜最佳)")
    tx_parser.add_argument("--device", type=str, default=None,
                           help="運算裝置 (cpu/cuda)")
    tx_parser.add_argument("--language", default="zh",
                           help="語言代碼")
    tx_parser.add_argument("--faster", action="store_true",
                           help="使用 faster-whisper")
    tx_parser.add_argument("--word-timestamps", action="store_true",
                           help="輸出逐詞時間戳")
    tx_parser.add_argument("--no-traditional", action="store_true",
                             help="關閉簡轉繁轉換")
    tx_parser.add_argument("--beam-size", type=int, default=5,
                             help="Beam search 寬度 (預設: 5)")
    tx_parser.add_argument("--best-of", type=int, default=5,
                             help="候選數 (預設: 5)")
    tx_parser.add_argument("--temperature", type=float, default=0.0,
                             help="取樣溫度 (預設: 0.0)")
    tx_parser.add_argument("--prompt", type=str, default=None,
                             help="自訂提示詞")

    dict_parser = subparsers.add_parser("dictate", help="語音聽寫 (桌面疊加層 + 熱鍵開關)")
    dict_parser.add_argument("--model", default="base",
                              choices=["tiny", "base", "small", "medium", "breeze-asr-25"],
                              help="Whisper 模型大小 (tiny最快但較不準, base推薦, breeze-asr-25中英夾雜最佳)")
    dict_parser.add_argument("--language", default="zh",
                              help="語言代碼")
    dict_parser.add_argument("--prompt", type=str, default=None,
                              help="初始提示詞 (引導模型偏向常用詞彙)")

    typedict_parser = subparsers.add_parser("typedict", help="語音打字機 (純背景，文字直接貼進 Word/LINE)")
    typedict_parser.add_argument("--model", default="breeze-asr-25",
                                  choices=["tiny", "base", "small", "medium", "breeze-asr-25"],
                                  help="模型 (預設 breeze-asr-25，中英夾雜最佳)")
    typedict_parser.add_argument("--language", default="zh",
                                  help="語言代碼")
    typedict_parser.add_argument("--prompt", type=str, default=None,
                                  help="初始提示詞")

    args = parser.parse_args()

    if args.command == "devices":
        cmd_devices(args)
    elif args.command == "live":
        cmd_live(args)
    elif args.command == "transcribe":
        cmd_transcribe(args)
    elif args.command == "dictate":
        from .dictate import run_dictate
        run_dictate(model_name=args.model, language=args.language,
                    initial_prompt=args.prompt)
    elif args.command == "typedict":
        from .dictate import run_voice_dictate
        run_voice_dictate(model_name=args.model, language=args.language,
                          initial_prompt=args.prompt)
    else:
        parser.print_help()


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"\n錯誤: {e}", file=sys.stderr)
        import traceback
        traceback.print_exc()
        sys.exit(1)
