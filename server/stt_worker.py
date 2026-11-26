"""Persistent local PCM transcription worker. Input/output use JSON Lines."""
import base64
import json
import os
import sys
import time

try:
    import numpy as np
except ImportError:
    np = None

try:
    from faster_whisper import WhisperModel
except ImportError:
    WhisperModel = None


def emit_json(stdout, payload):
    print(json.dumps(payload), file=stdout, flush=True)


def process_stream(stdin, stdout, transcribe_fn):
    for line in stdin:
        started = time.monotonic()
        request = {}
        try:
            request = json.loads(line)
            pcm = base64.b64decode(request["pcm"], validate=True)
            if len(pcm) % 2:
                raise ValueError("PCM byte count must be even")
            text, language = transcribe_fn(pcm)
            emit_json(
                stdout,
                {
                    "id": request["id"],
                    "text": text,
                    "language": language,
                    "elapsedMs": round((time.monotonic() - started) * 1000),
                },
            )
        except Exception as exc:
            emit_json(stdout, {"id": request.get("id"), "error": str(exc)})


def main():
    if WhisperModel is None or np is None:
        msg = "Could not load local STT model: faster_whisper or numpy is not installed"
        emit_json(sys.stdout, {"id": 0, "error": msg})
        raise RuntimeError(msg)

    try:
        model = WhisperModel(
            os.environ.get("STT_MODEL", "base"),
            device="cpu",
            compute_type="int8",
            download_root=os.path.join(os.path.dirname(__file__), "..", ".tmp", "whisper"),
            cpu_threads=4,
            num_workers=1,
        )
        emit_json(sys.stdout, {"ready": True})
    except Exception as exc:
        emit_json(sys.stdout, {"id": 0, "error": f"Could not load local STT model: {exc}"})
        raise

    def _transcribe(pcm_bytes):
        audio = np.frombuffer(pcm_bytes, dtype="<i2").astype(np.float32) / 32768.0
        segments, info = model.transcribe(audio, beam_size=1, vad_filter=True)
        return " ".join(segment.text.strip() for segment in segments).strip(), info.language

    process_stream(sys.stdin, sys.stdout, _transcribe)


if __name__ == "__main__":
    main()
