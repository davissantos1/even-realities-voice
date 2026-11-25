"""Persistent local PCM transcription worker. Input/output use JSON Lines."""
import base64
import json
import os
import sys
import time

try:
    import numpy as np
    from faster_whisper import WhisperModel

    model = WhisperModel(
        os.environ.get("STT_MODEL", "base"),
        device="cpu",
        compute_type="int8",
        download_root=os.path.join(os.path.dirname(__file__), "..", ".tmp", "whisper"),
        cpu_threads=4,
        num_workers=1,
    )
    print(json.dumps({"ready": True}), flush=True)
except Exception as exc:
    print(json.dumps({"id": 0, "error": f"Could not load local STT model: {exc}"}), flush=True)
    raise

for line in sys.stdin:
    started = time.monotonic()
    request = {}
    try:
        request = json.loads(line)
        pcm = base64.b64decode(request["pcm"], validate=True)
        if len(pcm) % 2:
            raise ValueError("PCM byte count must be even")
        audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768.0
        segments, info = model.transcribe(audio, beam_size=1, vad_filter=True)
        text = " ".join(segment.text.strip() for segment in segments).strip()
        print(json.dumps({
            "id": request["id"],
            "text": text,
            "language": info.language,
            "elapsedMs": round((time.monotonic() - started) * 1000),
        }), flush=True)
    except Exception as exc:
        print(json.dumps({"id": request.get("id"), "error": str(exc)}), flush=True)
