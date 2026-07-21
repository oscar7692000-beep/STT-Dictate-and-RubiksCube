import json
from datetime import timedelta
from pathlib import Path
from typing import List


def _fmt_timestamp(seconds: float) -> str:
    td = timedelta(seconds=seconds)
    total = int(td.total_seconds())
    h, r = divmod(total, 3600)
    m, s = divmod(r, 60)
    ms = int((seconds - int(seconds)) * 1000)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"


def _fmt_srt_timestamp(seconds: float) -> str:
    td = timedelta(seconds=seconds)
    total = int(td.total_seconds())
    h, r = divmod(total, 3600)
    m, s = divmod(r, 60)
    ms = int((seconds - int(seconds)) * 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


class Exporter:
    def __init__(self, output_dir: str = "."):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def export_txt(self, text: str, filename: str = "transcript.txt"):
        path = self.output_dir / filename
        path.write_text(text, encoding="utf-8")
        return str(path)

    def export_srt(self, segments: List[dict], filename: str = "transcript.srt"):
        path = self.output_dir / filename
        lines = []
        for i, seg in enumerate(segments, 1):
            start = _fmt_srt_timestamp(seg.get("start", 0))
            end = _fmt_srt_timestamp(seg.get("end", 0))
            text = seg.get("text", "").strip()
            lines.append(f"{i}")
            lines.append(f"{start} --> {end}")
            lines.append(text)
            lines.append("")
        path.write_text("\n".join(lines), encoding="utf-8")
        return str(path)

    def export_vtt(self, segments: List[dict], filename: str = "transcript.vtt"):
        path = self.output_dir / filename
        lines = ["WEBVTT", ""]
        for seg in segments:
            start = _fmt_timestamp(seg.get("start", 0))
            end = _fmt_timestamp(seg.get("end", 0))
            text = seg.get("text", "").strip()
            lines.append(f"{start} --> {end}")
            lines.append(text)
            lines.append("")
        path.write_text("\n".join(lines), encoding="utf-8")
        return str(path)

    def export_json(self, data: dict, filename: str = "transcript.json"):
        path = self.output_dir / filename
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        return str(path)

    def export_all(self, text: str, segments: List[dict],
                   basename: str = "transcript") -> dict:
        paths = {}
        paths["txt"] = self.export_txt(text, f"{basename}.txt")
        paths["json"] = self.export_json(
            {"text": text, "segments": segments}, f"{basename}.json"
        )
        if segments:
            paths["srt"] = self.export_srt(segments, f"{basename}.srt")
            paths["vtt"] = self.export_vtt(segments, f"{basename}.vtt")
        return paths
